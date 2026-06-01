import Contact from '../models/Contact.js';
import nodemailer from 'nodemailer';

export const createContact = async (req, res, next) => {
  try {
    const { fullName, phone, email, subject, message } = req.body;
    
    if (!fullName || !phone || !subject || !message) {
      return res.status(400).json({ success: false, message: 'Full name, phone, subject, and message are required' });
    }
    
    const submission = await Contact.create({
      fullName,
      phone,
      email,
      subject,
      message
    });
    
    // Attempt sending email alerts
    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      try {
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: { 
            user: process.env.EMAIL_USER, 
            pass: process.env.EMAIL_PASS 
          }
        });
        
        const companyEmail = process.env.EMAIL_USER || 'solvixgo@gmail.com';
        
        // 1. Send copy to Company
        await transporter.sendMail({
          from: `"Solvix Go Notifications" <${process.env.EMAIL_USER}>`,
          to: companyEmail,
          subject: `New Contact Submission: ${subject}`,
          html: `
            <div style="font-family: Arial, sans-serif; padding: 20px; color: #1a1a2e; background-color: #f8f9fc;">
              <h2 style="color: #0D1B4D; border-bottom: 2px solid #F47B00; padding-bottom: 10px;">New Solvix Go Inquiry Received</h2>
              <p><b>From:</b> ${fullName}</p>
              <p><b>Phone:</b> ${phone}</p>
              <p><b>Email:</b> ${email || 'Not provided'}</p>
              <p><b>Subject:</b> ${subject}</p>
              <div style="background-color: #ffffff; padding: 15px; border-left: 4px solid #F47B00; border-radius: 4px; margin-top: 15px;">
                <p style="margin: 0; font-weight: bold; color: #0D1B4D;">Message:</p>
                <p style="margin: 10px 0 0 0; line-height: 1.6;">${message}</p>
              </div>
            </div>
          `
        });
        console.log(`[EMAIL SENT]: New inquiry notification sent to company at ${companyEmail}`);

        // 2. Send copy to Submitter (if email is provided)
        if (email) {
          await transporter.sendMail({
            from: `"Solvix Go" <${process.env.EMAIL_USER}>`,
            to: email,
            subject: `We Received Your Inquiry: ${subject}`,
            html: `
              <div style="font-family: Arial, sans-serif; padding: 20px; color: #1a1a2e; background-color: #f8f9fc;">
                <h2 style="color: #0D1B4D; border-bottom: 2px solid #F47B00; padding-bottom: 10px;">Thank You for Contacting Solvix Go!</h2>
                <p>Hello ${fullName},</p>
                <p>We have successfully received your inquiry, and our support team will reach out to you shortly via phone or email.</p>
                <div style="background-color: #ffffff; padding: 15px; border-left: 4px solid #F47B00; border-radius: 4px; margin: 15px 0;">
                  <p style="margin: 0; font-weight: bold; color: #0D1B4D;">Copy of your message:</p>
                  <p><b>Subject:</b> ${subject}</p>
                  <p style="margin: 10px 0 0 0; line-height: 1.6;">${message}</p>
                </div>
                <p style="font-size: 0.9em; color: #666; margin-top: 20px; border-top: 1px solid #ddd; padding-top: 10px;">
                  This is an automated copy of your submission. Please do not reply directly to this email. For urgent assistance, contact us on WhatsApp: +2348128830983.
                </p>
              </div>
            `
          });
          console.log(`[EMAIL SENT]: Inquiry confirmation sent to customer at ${email}`);
        }
      } catch (err) {
        console.error('[EMAIL ERROR]: Failed to send email(s):', err.message);
      }
    } else {
      const companyEmail = process.env.EMAIL_USER || 'solvixgo@gmail.com';
      console.log(`\n======================================================`);
      console.log(`[CONTACT NOTIFICATION (EMAIL MOCKED)]:`);
      console.log(`To Company: ${companyEmail}`);
      if (email) {
        console.log(`To Customer: ${email}`);
      }
      console.log(`From: ${fullName} (${phone})`);
      console.log(`Subject: ${subject}`);
      console.log(`Message: ${message}`);
      console.log(`======================================================\n`);
    }
    
    res.status(201).json({ success: true, data: submission });
  } catch (err) {
    next(err);
  }
};

export const getContacts = async (req, res, next) => {
  try {
    const submissions = await Contact.find().sort({ createdAt: -1 });
    res.json({ success: true, count: submissions.length, data: submissions });
  } catch (err) {
    next(err);
  }
};

export const updateContactStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['New', 'In Progress', 'Resolved', 'Cancelled'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value' });
    }
    
    const submission = await Contact.findById(req.params.id);
    if (!submission) {
      return res.status(404).json({ success: false, message: 'Inquiry submission not found' });
    }
    
    submission.status = status;
    await submission.save();
    
    res.json({ success: true, data: submission });
  } catch (err) {
    next(err);
  }
};

export const deleteContact = async (req, res, next) => {
  try {
    const submission = await Contact.findById(req.params.id);
    if (!submission) {
      return res.status(404).json({ success: false, message: 'Inquiry submission not found' });
    }
    
    await submission.deleteOne();
    res.json({ success: true, message: 'Inquiry record deleted successfully' });
  } catch (err) {
    next(err);
  }
};
