(() => {
  const easyPrompts = [
    'Apple', 'Sun', 'Balloon', 'Sock', 'Fish', 'House', 'Star', 'Umbrella',
    'Cupcake', 'Kite', 'Leaf', 'Spoon', 'Snail', 'Pencil', 'Hat', 'Banana',
    'Candle', 'Flower', 'Pizza slice', 'Backpack', 'Boot', 'Watermelon',
    'Turtle', 'Teacup', 'Lollipop', 'Snowman', 'Acorn', 'Moon', 'Toothbrush',
    'Rubber duck', 'Carrot', 'Mushroom', 'Glasses', 'Ladybug', 'Mitten',
  ];
  const hardPrompts = [
    'School bus', 'Robot', 'Lighthouse', 'Roller skate', 'Fire truck',
    'Ferris wheel', 'Treehouse', 'Octopus', 'Sailboat', 'Helicopter',
    'Sandcastle', 'Toy train', 'Hot air balloon', 'Dinosaur', 'Guitar',
    'Castle', 'Ice cream truck', 'Telescope', 'Piano', 'Windmill',
    'Submarine', 'Peacock', 'Basketball hoop', 'Cuckoo clock', 'Tractor',
    'Bicycle', 'Dragon', 'Pirate ship', 'Astronaut', 'Treasure chest',
    'Giraffe', 'Ice skate', 'Taco stand', 'Carousel horse', 'Trampoline',
  ];

  function makeDeck(prompts) {
    let deck = [];
    let previous;
    return () => {
      if (deck.length === 0) {
        deck = [...prompts];
        for (let i = deck.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [deck[i], deck[j]] = [deck[j], deck[i]];
        }
        const last = deck.length - 1;
        if (deck[last] === previous) {
          [deck[0], deck[last]] = [deck[last], deck[0]];
        }
      }
      previous = deck.pop();
      return previous;
    };
  }

  function makeBot(name, seconds, minInterval, maxInterval, hardChance) {
    const events = [];
    let score = 0;
    let time = 0;
    while (time < seconds) {
      time += minInterval + Math.random() * (maxInterval - minInterval);
      if (time > seconds) break;
      score += Math.random() < hardChance ? 2 : 1;
      events.push({ time, score });
    }
    return { name, events };
  }

  window.makeRace = function makeRace(seconds,pack) {
    const duration = Number.isFinite(seconds) && seconds > 0 ? seconds : 30;
    const nextEasy = makeDeck(pack?.easy||easyPrompts);
    const nextHard = makeDeck(pack?.hard||hardPrompts);
    const nextPair = () => ({ easy: nextEasy(), hard: nextHard() });
    const bots = [
      makeBot('Computer 1', duration, 11, 20, 0.28),
      makeBot('Computer 2', duration, 14, 24, 0.18),
    ];
    let pair = nextPair();
    let score = 0;

    return {
      get pair() { return pair; },
      get score() { return score; },
      get bots() { return bots; },
      skip(){pair=nextPair()},
      submit(level) {
        if (level !== 'easy' && level !== 'hard') return 0;
        const points = level === 'hard' ? 2 : 1;
        score += points;
        pair = nextPair();
        return points;
      },
      standings(elapsedSeconds) {
        const entries = [{ name: 'You', score }];
        for (const { name, events } of bots) {
          let botScore = 0;
          for (const event of events) {
            if (event.time > elapsedSeconds) break;
            botScore = event.score;
          }
          entries.push({ name, score: botScore });
        }
        return entries.sort((a, b) => b.score - a.score);
      },
    };
  };
})();
