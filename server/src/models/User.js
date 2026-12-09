import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: ['STUDENT', 'ADMIN'],
      default: 'STUDENT',
    },
    avatar: {
      type: String,
      default: '',
    },
    bio: {
      type: String,
      maxlength: [500, 'Bio cannot exceed 500 characters'],
      default: '',
    },
    institution: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
    lastLogin: { type: Date },
    xp: { type: Number, default: 0 },
    streak: { type: Number, default: 0 },
    lastActivityDate: { type: Date },
    skills: {
      problemSolving: { type: Number, default: 0, min: 0, max: 100 },
      programmingFundamentals: { type: Number, default: 0, min: 0, max: 100 },
      dataStructures: { type: Number, default: 0, min: 0, max: 100 },
      algorithms: { type: Number, default: 0, min: 0, max: 100 },
      debugging: { type: Number, default: 0, min: 0, max: 100 },
      codeQuality: { type: Number, default: 0, min: 0, max: 100 },
      projectDevelopment: { type: Number, default: 0, min: 0, max: 100 },
      apiDevelopment: { type: Number, default: 0, min: 0, max: 100 },
      databaseFundamentals: { type: Number, default: 0, min: 0, max: 100 },
      collaboration: { type: Number, default: 0, min: 0, max: 100 },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.password;
        return ret;
      },
    },
  }
);

// Hash password before save
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare passwords
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Update streak logic
userSchema.methods.updateStreak = function () {
  const now = new Date();
  const last = this.lastActivityDate;
  if (last) {
    const diffDays = Math.floor((now - last) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      this.streak += 1;
    } else if (diffDays > 1) {
      this.streak = 1;
    }
    // same day — no change
  } else {
    this.streak = 1;
  }
  this.lastActivityDate = now;
};

/**
 * Increment specified skill scores, defaulting missing/nullish values to 0
 * and clamping each score to [0, 100].
 * @param {Record<string, number>} increments
 */
userSchema.methods.incrementSkills = function (increments) {
  if (!this.skills || !increments) return;
  const skillsObj = this.skills.toObject ? this.skills.toObject() : this.skills;
  if (!skillsObj || typeof skillsObj !== 'object') return;
  for (const [skill, delta] of Object.entries(increments)) {
    if (Object.prototype.hasOwnProperty.call(skillsObj, skill) && typeof delta === 'number') {
      this.skills[skill] = Math.min(100, Math.max(0, (this.skills[skill] ?? 0) + delta));
    }
  }
};

userSchema.index({ role: 1 });

export default mongoose.model('User', userSchema);
