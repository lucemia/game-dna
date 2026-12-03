/* C-18 demo song: "Drill at the fence", the chart as data plus the pure functions the demo and the Node checker share.
   A cue = one strike the player owes on a beat. Each cue is told twice before it lands: its note enters the cue strip
   leadBeats beats ahead, and the drill master raises his sword one beat ahead. ASCII only. */
(function (root) {
  'use strict';
  var SONG = {
    title: 'DRILL AT THE FENCE', bpm: 108, beatsPerBar: 4, countIn: 2, leadBeats: 2, raiseBeats: 1, minGapMs: 400, tellMinBeats: 1,
    sections: [
      { name: 'Warm-up', bars: ['x.x.', 'x.x.', 'x.x.', 'x.xx'] },
      { name: 'Steady', bars: ['xxx.', 'xxx.', 'x.xx', 'xxx.'] },
      { name: 'The gap', bars: ['xx.x', '.xx.', 'xx.x', 'x..x'] },
      { name: 'Finale', bars: ['xxxx', 'xx.x', 'xxxx', 'x...'] }
    ],
    star: { bar: 17, beat: 4 },        // the hidden skill-star beat (a cue of the Finale)
    end: { bar: 19, beat: 3 }          // finish() here: the results card
  };
  // cues as data: [{i, bar, beat, t, section, tellAt, raiseAt}] (t in beat-clock ms from bar 1 beat 1)
  function cues(song) {
    song = song || SONG;
    var ms = 60000 / song.bpm, bpb = song.beatsPerBar, out = [], bar = song.countIn + 1;
    song.sections.forEach(function (s) {
      s.bars.forEach(function (pat) {
        for (var b = 0; b < bpb; b++) if (pat.charAt(b) === 'x') {
          var i = (bar - 1) * bpb + b;
          out.push({ i: i, bar: bar, beat: b + 1, t: i * ms, section: s.name, tellAt: (i - song.leadBeats) * ms, raiseAt: (i - song.raiseBeats) * ms });
        }
        bar++;
      });
    });
    return out;
  }
  function beatMs(song) { return 60000 / (song || SONG).bpm; }
  function endT(song) { song = song || SONG; return ((song.end.bar - 1) * song.beatsPerBar + song.end.beat - 1) * beatMs(song); }
  // chart problems: [] = fine (min gap between owed strikes, every tell at least tellMinBeats ahead, star on a cue, end after the last cue)
  function check(song) {
    song = song || SONG;
    var p = [], C = cues(song), ms = beatMs(song);
    for (var i = 1; i < C.length; i++) if (C[i].t - C[i - 1].t < song.minGapMs - 1e-6) p.push('cues ' + (i - 1) + ' and ' + i + ' are ' + Math.round(C[i].t - C[i - 1].t) + ' ms apart (min ' + song.minGapMs + ')');
    C.forEach(function (c, i) {
      if (c.t - c.tellAt < song.tellMinBeats * ms - 1e-6) p.push('cue ' + i + ' tell lead ' + Math.round(c.t - c.tellAt) + ' ms < ' + song.tellMinBeats + ' beat');
      if (c.t - c.raiseAt < song.tellMinBeats * ms - 1e-6) p.push('cue ' + i + ' raise lead ' + Math.round(c.t - c.raiseAt) + ' ms < ' + song.tellMinBeats + ' beat');
      if (c.tellAt < 0) p.push('cue ' + i + ' tell before the song starts');
    });
    song.sections.forEach(function (s) { s.bars.forEach(function (b) { if (!/^[x.]+$/.test(b) || b.length !== song.beatsPerBar) p.push('bad bar "' + b + '" in ' + s.name); }); });
    if (!C.some(function (c) { return c.bar === song.star.bar && c.beat === song.star.beat; })) p.push('the star beat is not a cue');
    if (C.length && endT(song) <= C[C.length - 1].t + 200) p.push('the song ends on its last cue');
    return p;
  }
  // a press resolved against the chart: the F-04 rating r of the press; returns the cue it answers or null (an extra press)
  function cueFor(r, C, taken, t0) {
    if (!r || !r.beat) return null; t0 = t0 || 0;
    for (var i = 0; i < C.length; i++) if (Math.abs(C[i].t + t0 - r.beat.t) < 2 && !taken[i]) return i;
    return null;
  }
  root.GRADE_SONG = { song: SONG, cues: cues, beatMs: beatMs, endT: endT, check: check, cueFor: cueFor };
})(typeof window !== 'undefined' ? window : this);
