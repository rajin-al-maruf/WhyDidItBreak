const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    ingestionKey: {
      type: String,
      unique: true,
      sparse: true,
      select: false,
    },
    github: {
      repo: {
        type: String,
        trim: true,
        default: '',
      },
      branch: {
        type: String,
        trim: true,
        default: 'main',
      },
      token: {
        type: String,
        trim: true,
        select: false,
      },
      enabled: {
        type: Boolean,
        default: false,
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Project', projectSchema);