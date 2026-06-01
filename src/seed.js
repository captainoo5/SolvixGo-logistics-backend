import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Admin from './models/Admin.js';
import connectDB from './config/db.js';

dotenv.config();

const seedSuperadmin = async () => {
  try {
    await connectDB();

    const superadminExists = await Admin.findOne({ role: 'superadmin' });
    if (superadminExists) {
      console.log('Superadmin already exists in database:', superadminExists.email);
      process.exit(0);
    }

    const email = 'admin@solvixgo.com';
    const password = 'SuperSecurePassword2026';
    const name = 'Solvix Superadmin';

    await Admin.create({
      name,
      email,
      password,
      role: 'superadmin',
      isActive: true
    });

    console.log('================================================');
    console.log('Superadmin created successfully!');
    console.log(`Email: ${email}`);
    console.log(`Password: ${password}`);
    console.log('================================================');
    process.exit(0);
  } catch (err) {
    console.error('Error seeding database:', err.message);
    process.exit(1);
  }
};

seedSuperadmin();
