import User from './User.js';

describe('User.incrementSkills', () => {
  test('increments from 0 rather than falling back to non-zero defaults', () => {
    const user = new User({
      name: 'Test Student',
      email: 'student@example.com',
      password: 'Password123!',
    });

    user.incrementSkills({
      problemSolving: 2,
      programmingFundamentals: 2,
      dataStructures: 2,
      algorithms: 2,
    });

    expect(user.skills.problemSolving).toBe(2);
    expect(user.skills.programmingFundamentals).toBe(2);
    expect(user.skills.dataStructures).toBe(2);
    expect(user.skills.algorithms).toBe(2);
    expect(user.skills.debugging).toBe(0);
  });

  test('clamps updated skill values between 0 and 100 and ignores unknown keys', () => {
    const user = new User({
      name: 'Test Student',
      email: 'student2@example.com',
      password: 'Password123!',
      skills: {
        debugging: 99,
        codeQuality: 1,
      },
    });

    user.incrementSkills({
      debugging: 3,
      codeQuality: -5,
      nonExistentSkill: 10,
    });

    expect(user.skills.debugging).toBe(100);
    expect(user.skills.codeQuality).toBe(0);
    expect(user.skills.nonExistentSkill).toBeUndefined();
  });

  test('handles nullish skill properties and missing skills object safely', () => {
    const user = new User({
      name: 'Test Student',
      email: 'student3@example.com',
      password: 'Password123!',
    });
    user.skills.projectDevelopment = undefined;

    user.incrementSkills({ projectDevelopment: 4 });
    expect(user.skills.projectDevelopment).toBe(4);

    user.skills = undefined;
    expect(() => user.incrementSkills({ problemSolving: 2 })).not.toThrow();
  });
});
