import mongoose from 'mongoose';

const invitationSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  role: { type: String, enum: ['admin', 'member'], default: 'member' },
  tokenHash: { type: String, required: true, unique: true, select: false },
  status: { type: String, enum: ['pending', 'accepted', 'rejected', 'revoked', 'expired'], default: 'pending' },
  expiresAt: { type: Date, required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

invitationSchema.index(
  { workspaceId: 1, email: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } }
);
invitationSchema.index({ email: 1, status: 1, expiresAt: 1 });

invitationSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    delete ret.tokenHash;
    ret.id = ret._id;
    delete ret._id;
    return ret;
  }
});

export const Invitation = mongoose.model('Invitation', invitationSchema);
