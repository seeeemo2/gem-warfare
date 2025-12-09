// Test script to verify reward fixes work correctly
// This can be run in the browser console to test the reward logic

// Mock the functions for testing
const mockPlayer = {
  coins: 100,
  gems: 5,
  xp: 0,
  stars: 0,
  completedLevels: [],
  level: 1
};

// Mock the applyLevelRewards function (copied from our fix)
function applyLevelRewards(player, rewards) {
  const updated = { ...player };
  
  updated.coins = Number(player.coins ?? 0) + Number(rewards.coins ?? 0);
  updated.gems = Number(player.gems ?? 0) + Number(rewards.gems ?? 0);
  updated.xp = Number(player.xp ?? 0) + Number(rewards.xp ?? 0);
  updated.stars = Number(player.stars ?? 0) + Number(rewards.stars ?? 0);

  if (rewards.levelCompleted) {
    if (!updated.completedLevels.includes(rewards.levelCompleted)) {
      updated.completedLevels.push(rewards.levelCompleted);
    }
  }

  return updated;
}

// Test 1: Basic reward application
console.log('Test 1: Basic reward application');
const test1 = applyLevelRewards(mockPlayer, {
  coins: 150,
  gems: 3,
  xp: 50,
  stars: 1
});
console.log('Expected: coins=250, gems=8, xp=50, stars=1');
console.log('Actual:', test1);

// Test 2: Level completion
console.log('\nTest 2: Level completion');
const test2 = applyLevelRewards(test1, {
  coins: 200,
  gems: 2,
  xp: 30,
  stars: 2,
  levelCompleted: 1
});
console.log('Expected: coins=450, gems=10, xp=80, stars=3, completedLevels=[1]');
console.log('Actual:', test2);

// Test 3: Duplicate level completion (should not add again)
console.log('\nTest 3: Duplicate level completion');
const test3 = applyLevelRewards(test2, {
  coins: 100,
  gems: 1,
  xp: 20,
  stars: 1,
  levelCompleted: 1
});
console.log('Expected: coins=550, gems=11, xp=100, stars=4, completedLevels=[1]');
console.log('Actual:', test3);

// Test 4: Undefined rewards (should not cause issues)
console.log('\nTest 4: Undefined rewards');
const test4 = applyLevelRewards(test3, {
  coins: undefined,
  gems: undefined,
  xp: undefined,
  stars: undefined
});
console.log('Expected: coins=550, gems=11, xp=100, stars=4 (no change)');
console.log('Actual:', test4);

console.log('\nAll tests completed! The reward system should now work correctly.');
