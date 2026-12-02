GAME.addObstacle('gate', {
  name: 'Sliding gate',
  // a timber bar that slides up and down across a gap; o = {x, y (middle of its track), len, travel, period (s)}
  moving: function (o, t, P) {
    var y = o.y + Math.sin(t / 60 * 2 * Math.PI / (o.period || 2.4)) * (o.travel || 50) / 2, h = (o.len || 34) / 2;
    return { segs: [[o.x, y - h, o.x, y + h, 3.5]], circles: [] };
  },
  bounce: 0.7,
  box: function (o) { var r = (o.travel || 50) / 2 + (o.len || 34) / 2; return { x: o.x - 6, y: o.y - r, w: 12, h: r * 2 }; },
  draw: function (ctx, o, t, info) {           // the track under the ball, in world units
    var r = (o.travel || 50) / 2 + (o.len || 34) / 2;
    ctx.fillStyle = 'rgba(20,40,14,0.35)'; ctx.fillRect(o.x - 3, o.y - r, 6, r * 2);
    ctx.fillStyle = '#7a7364'; ctx.fillRect(o.x - 2, o.y - r, 4, r * 2);
  },
  drawTop: function (ctx, o, t, info) {        // the bar over the ball, flashing when hit
    var y = o.y + Math.sin(t / 60 * 2 * Math.PI / (o.period || 2.4)) * (o.travel || 50) / 2, h = (o.len || 34) / 2;
    ctx.fillStyle = 'rgba(20,40,14,0.35)'; ctx.fillRect(o.x - 2.5, y - h + 2, 7, h * 2);
    ctx.fillStyle = info.hit < 10 ? '#ffe6a8' : '#b0713a'; ctx.fillRect(o.x - 3.5, y - h, 7, h * 2);
    ctx.fillStyle = 'rgba(255,230,180,0.8)'; ctx.fillRect(o.x - 3.5, y - h, 2, h * 2);
    ctx.strokeStyle = '#5a3519'; ctx.lineWidth = 0.8; ctx.strokeRect(o.x - 3.5, y - h, 7, h * 2);
  }
});
GAME.addHole({ id: 'gatehouse', name: 'Gatehouse', par: 3,
  outline: [[20, 40], [340, 40], [340, 180], [20, 180]],
  walls: [[[200, 40], [200, 92]], [[200, 128], [200, 180]]],
  obstacles: [{ type: 'gate', x: 200, y: 110, len: 34, travel: 56, period: 2.4 }],
  tee: [50, 110], cup: [300, 110] });
