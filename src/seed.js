import mongoose from 'mongoose';
import dotenv from 'dotenv';
import connectDB from './config/db.js';
import Admin from './models/Admin.js';

dotenv.config();

const seed = async () => {
  try {
    await connectDB();
    console.log('Clearing database collections...');
    
    // Fetch all collections in the database
    const collections = await mongoose.connection.db.collections();
    for (let collection of collections) {
      // Clear the collection documents
      await collection.deleteMany({});
      console.log(`Successfully cleared collection: ${collection.collectionName}`);
    }
    
    console.log('Creating a new Super Admin account...');
    // Create new superadmin
    const superadmin = await Admin.create({
      name: 'Super Admin',
      email: 'info@solvixgo.com',
      password: '@SolvixGo!2026',
      role: 'superadmin',
      isActive: true
    });
    
    console.log('\n==================================================');
    console.log('DATABASE CLEARED AND INITIALIZED SUCCESSFULLY!');
    console.log('==================================================');
    console.log('Super Admin Credentials:');
    console.log(`Email:    ${superadmin.email}`);
    console.log('Password: @SolvixGo!2026');
    console.log('Role:     superadmin');
    console.log('==================================================\n');
    
    process.exit(0);
  } catch (err) {
    console.error('Error during database initialization:', err);
    process.exit(1);
  }
};

seed();
