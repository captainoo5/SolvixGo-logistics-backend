import mongoose from 'mongoose';

const developerCredentialSchema = new mongoose.Schema(
  {
    developer: { type: mongoose.Schema.Types.ObjectId, ref: 'Developer', required: true },
    publicKey: { type: String, required: true, unique: true },
    secretKeyHash: { type: String, required: true },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

const DeveloperCredential = mongoose.model('DeveloperCredential', developerCredentialSchema);
export default DeveloperCredential;
