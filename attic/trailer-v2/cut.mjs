// The cut. Three movements of the game's own score; shots: [name, first frame, beats, effects volume]
export const PARTS = [
  { mood: 'title', level: 0, rise: [[7, .3], [14, .6]], shots: [['alone', 0, 6], ['hunted', 20, 3], ['host', 0, 4], ['chain', 0, 5], ['divide', 20, 5]] },
  { mood: 'leaf', level: .7, rise: [[4, 1]], shots: [['vent', 0, 4, .8], ['mat', 0, 4, .8], ['sediment', 0, 4, .8], ['soil', 0, 4, .8], ['leaf', 0, 4, .8]] },
  { mood: 'boss', level: .8, rise: [[5, 1]], shots: [['worm', 0, 8, .9], ['wormdead', 100, 6, .9], ['chaos1', 0, 4, .7], ['chaos2', 40, 4, .7], ['titanb', 60, 6, .8], ['chaos3', 0, 4, .7], ['titan', 0, 8, .8], ['death2', 0, 6, .9]] },
];
export const TAIL = [['death2', 171, 3], ['card', 0, 2.6], ['logo', 0, 5]]; // seconds, without a score
export const SHOTFX = [[5.65, 'play', 'syntrophy', {}], [6.3, 'play', 'divide', {}]]; // [seconds after the score stops, ...]
