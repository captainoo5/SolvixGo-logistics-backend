import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Admin from './models/Admin.js';
import Service from './models/Service.js';
import Partner from './models/Partner.js';
import Testimonial from './models/Testimonial.js';
import Post from './models/Post.js';

dotenv.config();

const servicesData = [
  {
    name: 'Pickup & Delivery',
    description: 'We pick up and deliver your packages to any location within Gombe Metropolis. Fast, safe, and reliable same-day delivery.',
    badge: 'Popular',
    displayOrder: 1,
    isActive: true
  },
  {
    name: 'Buy & Deliver',
    description: 'Tell us what you need to buy (groceries, food, pharmaceuticals) and we will buy and deliver it straight to your doorstep.',
    badge: '',
    displayOrder: 2,
    isActive: true
  },
  {
    name: 'Business Delivery',
    description: 'Dedicated logistics solutions for vendors, social media sellers, local shops, and e-commerce brands in Gombe.',
    badge: '',
    displayOrder: 3,
    isActive: true
  },
  {
    name: 'Express Delivery',
    description: 'Need urgent dispatch? Our express delivery guarantees priority pickup and drop-off within Gombe Metropolis under 45 minutes.',
    badge: 'NEW',
    displayOrder: 4,
    isActive: true
  },
  {
    name: 'Subscription Plan',
    description: 'Customized weekly or monthly discount delivery packages for high-volume merchants, vendors, and corporate partners.',
    badge: 'Hot',
    displayOrder: 5,
    isActive: true
  },
  {
    name: 'Business Marketing',
    description: 'Professional social media management, brand development, and digital marketing integrations tailored to your business growth.',
    badge: '',
    displayOrder: 6,
    isActive: true
  },
  {
    name: 'Business Consulting',
    description: 'Operational audit and consultation support for businesses looking to optimize supply chains and logistics metrics.',
    badge: '',
    displayOrder: 7,
    isActive: true
  }
];

const partnersData = [
  { name: 'HealthPlus Pharmacy', website: 'https://healthplus.ng', isActive: true },
  { name: 'Mama Cass Foods', website: 'https://mamacass.ng', isActive: true },
  { name: 'Gombe Mart', website: 'https://gombemart.ng', isActive: true },
  { name: 'Swift Supplies Ltd', website: '', isActive: true },
  { name: 'Fashion Hub NG', website: '', isActive: true },
  { name: 'Savanna Grill', website: '', isActive: true },
  { name: 'MedExpress Clinic', website: '', isActive: true },
  { name: 'TechZone Gombe', website: '', isActive: true }
];

const testimonialsData = [
  {
    customerName: 'Aisha Abdullahi',
    location: 'Tudun Wada, Gombe',
    rating: 5,
    review: 'Solvix Go has completely changed how I run my fashion business. The delivery is always on time and the riders are extremely professional. I order at least 3 times a week!',
    isApproved: true
  },
  {
    customerName: 'Emmanuel Danladi',
    location: 'Ajiya, Gombe',
    rating: 5,
    review: 'Best delivery service in Gombe! They picked up my urgent pharmacy orders and delivered same day. The Buy & Deliver service is an absolute lifesaver.',
    isApproved: true
  },
  {
    customerName: 'Musa Ibrahim',
    location: 'Jekadafari, Gombe',
    rating: 5,
    review: 'Very reliable and fast. I use them for my restaurant deliveries every day. They never disappoint, and the pricing is very reasonable for the quality of service.',
    isApproved: true
  }
];

const seedDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/solvixgo');
    console.log('Connected to MongoDB for seeding...');

    // Clear existing data
    await Admin.deleteMany({});
    await Service.deleteMany({});
    await Partner.deleteMany({});
    await Testimonial.deleteMany({});
    await Post.deleteMany({});
    console.log('Cleared existing database models...');

  
    // Seed Services
    await Service.insertMany(servicesData);
    console.log('Seeded default services...');

    // Seed Partners
    await Partner.insertMany(partnersData);
    console.log('Seeded default marquee partners...');

    // Seed Testimonials
    await Testimonial.insertMany(testimonialsData);
    console.log('Seeded default customer testimonials...');

    console.log('Seeding completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Seeding error:', error);
    process.exit(1);
  }
};

seedDB();
