import mongoose from 'mongoose';

const apiRequestLogSchema = new mongoose.Schema(
  {
    developerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Developer', required: true },
    endpoint: { type: String, required: true },
    method: { type: String, required: true },
    statusCode: { type: Number, required: true },
    responseTime: { type: Number, required: true }
  },
  { timestamps: true }
);

const ApiRequestLog = mongoose.model('ApiRequestLog', apiRequestLogSchema);
export default ApiRequestLog;
