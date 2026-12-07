#!/usr/bin/env node

import readline from 'node:readline/promises';
import { execSync } from 'node:child_process';
import { stdin as input, stdout as output } from 'node:process';
import { createClient } from '@supabase/supabase-js';
import Ws from 'ws';
import { loadDotEnvLocal } from './lib/env-loader.mjs';

async function askHiddenPassword(rl, promptText) {
  if (!input.isTTY) {
    throw new Error('Interactive TTY is required for hidden password input.');
  }
  try {
    execSync('stty -echo', { stdio: 'inherit' });
    const pw = await rl.question(promptText);
    return pw;
  } finally {
    try {
      execSync('stty echo', { stdio: 'inherit' });
    } catch {
      // Ignore restore error
    }
    output.write('\n');
  }
}

async function askRequired(rl, label, minLen = 1) {
  while (true) {
    const val = (await rl.question(`${label}: `)).trim();
    if (val.length >= minLen) return val;
    console.log(`  Please enter at least ${minLen} character(s).`);
  }
}

async function askEmail(rl, label) {
  const re = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
  while (true) {
    const val = (await rl.question(`${label}: `)).trim().toLowerCase();
    if (re.test(val)) return val;
    console.log('  Please enter a valid email address.');
  }
}

async function askPassword(rl, label) {
  while (true) {
    const pw = await askHiddenPassword(rl, `${label} (min 8 chars, hidden): `);
    if (pw && pw.length >= 8) return pw;
    console.log('  Password must be at least 8 characters long.');
  }
}

async function provisionStudent(supabase, index, rl) {
  console.log(`\n--- ACCOUNT ${index} — STUDENT ---`);
  const fullName = await askRequired(rl, 'Full Name', 2);
  const email = await askEmail(rl, 'Email Address');
  const password = await askPassword(rl, 'Password');
  const registrationNumber = await askRequired(rl, 'GU Registration Number', 3);
  const collegeRollNumber = await askRequired(rl, 'College Roll Number', 1);
  const department = (await rl.question('Department [Professional Studies]: ')).trim() || 'Professional Studies';
  const semester = (await rl.question('Semester [1st Semester]: ')).trim() || '1st Semester';
  const phone = await askRequired(rl, 'Phone Number (min 7 digits)', 7);

  // Duplicate checks
  const [{ data: existingEmail }, { data: existingReg }, { data: existingRoll }] = await Promise.all([
    supabase.from('students').select('id').ilike('email', email).maybeSingle(),
    supabase.from('students').select('id').ilike('registration_number', registrationNumber).maybeSingle(),
    supabase.from('students').select('id').ilike('college_roll_number', collegeRollNumber).maybeSingle(),
  ]);

  if (existingEmail) throw new Error(`Student email already exists: ${email}`);
  if (existingReg) throw new Error(`Registration number already exists: ${registrationNumber}`);
  if (existingRoll) throw new Error(`College roll number already exists: ${collegeRollNumber}`);

  const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
      registration_number: registrationNumber,
      college_roll_number: collegeRollNumber,
      department,
      semester,
      role: 'student',
    },
  });

  if (authErr || !authData?.user) {
    throw new Error(`Auth creation failed for ${email}: ${authErr?.message || 'Unknown error'}`);
  }

  const userId = authData.user.id;
  const { error: insertErr } = await supabase.from('students').insert({
    id: userId,
    full_name: fullName,
    registration_number: registrationNumber,
    college_roll_number: collegeRollNumber,
    department,
    semester,
    email,
    phone,
    is_active: true,
  });

  if (insertErr) {
    await supabase.auth.admin.deleteUser(userId);
    throw new Error(`Student profile insert failed (rolled back auth user): ${insertErr.message}`);
  }

  console.log(`  [OK] Student ${index} created -> ID: ${userId}`);
  return { userId, email, fullName, role: 'student' };
}

async function provisionAdmin(supabase, rl) {
  console.log('\n--- ACCOUNT 3 — ADMIN ---');
  const name = await askRequired(rl, 'Admin Full Name', 2);
  const email = await askEmail(rl, 'Admin Email Address');
  const password = await askPassword(rl, 'Admin Password');
  const roleInput = (await rl.question('Admin Role (admin / super_admin) [admin]: ')).trim() || 'admin';
  const role = roleInput === 'super_admin' ? 'super_admin' : 'admin';

  const { data: existingAdmin } = await supabase
    .from('admin_users')
    .select('id')
    .ilike('email', email)
    .maybeSingle();

  if (existingAdmin) {
    throw new Error(`Admin email already exists: ${email}`);
  }

  const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
  });

  if (authErr || !authData?.user) {
    throw new Error(`Auth creation failed for admin ${email}: ${authErr?.message || 'Unknown error'}`);
  }

  const userId = authData.user.id;
  const { error: insertErr } = await supabase.from('admin_users').insert({
    id: userId,
    name,
    email,
    role,
    is_active: true,
  });

  if (insertErr) {
    await supabase.auth.admin.deleteUser(userId);
    throw new Error(`Admin profile insert failed (rolled back auth user): ${insertErr.message}`);
  }

  console.log(`  [OK] Admin created -> ID: ${userId} (role: ${role})`);
  return { userId, email, name, role };
}

async function main() {
  loadDotEnvLocal();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !secretKey || supabaseUrl.includes('your-project-ref')) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local');
  }

  const supabase = createClient(supabaseUrl, secretKey, {
    realtime: typeof WebSocket === 'undefined' ? { transport: Ws } : undefined,
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const rl = readline.createInterface({ input, output });
  try {
    console.log('Dispur College Digital Library — Secure Account Provisioning');
    console.log('Target Supabase Project:', new URL(supabaseUrl).host);

    const s1 = await provisionStudent(supabase, 1, rl);
    const s2 = await provisionStudent(supabase, 2, rl);
    const admin = await provisionAdmin(supabase, rl);

    console.log('\nProvisioning complete:');
    console.log('  Student 1:', s1.userId, `(${s1.email})`);
    console.log('  Student 2:', s2.userId, `(${s2.email})`);
    console.log('  Admin:    ', admin.userId, `(${admin.email}, ${admin.role})`);
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error('\nProvisioning aborted:', err.message || err);
  process.exit(1);
});
