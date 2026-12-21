// Staging for a crowd (see.js --do app/see/swarm.js --film 5 --wide --hero none): two squads
// of 20 wave soldiers walk into each other at the spot, so many small bodies can be read at once.
S.at(0, () => {
  for (const team of [0, 1]) for (let i = 0; i < 20; i++) {
    const back = Math.floor(i / 5), b = makeSoldier(team, 1, back < 2 ? 'melee' : 'ranged');
    b.x = at[0] + (team ? 1 : -1) * (54 + back * 16); b.y = at[1] + (i % 5 - 2) * 14;
    // on the lane from here on: the waypoints behind it are done with
    while (b.wayI < b.way.length && (b.way[b.wayI].x - b.x) * (team ? -1 : 1) < 8) b.wayI++;
    robots.push(b);
  }
});
