import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  status: {
    type: String,
    enum: ['planning', 'active', 'on_hold', 'completed', 'archived'],
    default: 'planning'
  },
  priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
  startDate: { type: Date, default: null },
  dueDate: { type: Date, default: null },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  members: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], default: [] }
}, { timestamps: true });

projectSchema.index({ workspaceId: 1, updatedAt: -1 });
projectSchema.index({ workspaceId: 1, status: 1 });
projectSchema.index({ workspaceId: 1, priority: 1 });
projectSchema.index({ workspaceId: 1, ownerId: 1 });
projectSchema.index({ workspaceId: 1, members: 1 });
projectSchema.index({ name: 'text', description: 'text' });

projectSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    ret.id = ret._id;
    delete ret._id;
    return ret;
  }
});

export const Project = mongoose.model('Project', projectSchema);
