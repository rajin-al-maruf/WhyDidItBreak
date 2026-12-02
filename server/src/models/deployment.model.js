const mongoose = require('mongoose');

const deploymentSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    release: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    environment: {
      type: String,
      default: 'production',
      trim: true,
      maxlength: 50,
    },
    commitSha: {
      type: String,
      trim: true,
      maxlength: 64,
    },
  },
  { timestamps: true }
);

deploymentSchema.index({ project: 1, createdAt: -1 });

module.exports = mongoose.model('Deployment', deploymentSchema);