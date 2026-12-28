// The cut. Three movements of the game's own score; shots: [name, first frame, beats, effects volume]
export const PARTS = [
  { mood: 'title', level: 0, rise: [[7, .3], [14, .6]], shots: [['alone', 0, 6], ['hunted', 0, 4], ['host', 0, 4], ['chain', 0, 4], ['divide', 10, 5], ['sealno', 30, 5], ['seal0b', 0, 5]] },
  { mood: 'leaf', level: .7, rise: [[4, 1]], shots: [['plateA', 0, 5, 1], ['plateB', 0, 8, 1], ['Lv', 0, 4, .9], ['Lm', 0, 4, .9], ['Ls', 0, 4, .9], ['Lo', 0, 4, .8], ['Ll', 0, 4, .8]] },
  { mood: 'boss', level: .8, rise: [[5, 1]], shots: [['x12', 0, 5, .9], ['combo2', 0, 7, 1], ['x2', 60, 4, .8], ['m4', 160, 4, .8], ['w3', 0, 6, .9], ['x3', 30, 4, .8], ['x8', 60, 4, .8], ['x5', 60, 4, .8], ['t2', 0, 8, .9], ['d1', 55, 5, .9]] },
];
export const TAIL = [['d1', 198, 2.6], ['card', 0, 2.6], ['logo', 0, 5]]; // seconds, without a score
export const SHOTFX = [[5.65, 'play', 'combo:holo', {}], [6.3, 'play', 'divide', {}]]; // [seconds after the score stops, ...]
