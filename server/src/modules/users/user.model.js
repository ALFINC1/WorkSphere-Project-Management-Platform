import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, lowercase: true, trim: true, unique: true, index: true },
  passwordHash: { type: String, required: true, select: false },
  avatar: { type: String, trim: true, default: '' },
  jobTitle: { type: String, trim: true, maxlength: 100, default: '' },
  role: { type: String, enum: ['member', 'admin', 'owner'], default: 'member' },
  status: { type: String, enum: ['active', 'suspended', 'pending'], default: 'active' }
}, { timestamps: true });

userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.passwordHash;
    delete ret.__v;
    ret.id = ret._id;
    delete ret._id;
    return ret;
  }
});

export const User = mongoose.model('User', userSchema);
