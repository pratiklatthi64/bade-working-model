/**
 * MechLab Educational Data
 * ---------------------------------------------------------------------------
 * Contains:
 * 1. Topic definitions & Concept Cards (plain English, max 5 lines, real-life
 *    examples like crane, bridge, bicycle, seesaw, plus Formula in Plain Words)
 * 2. Practice Quiz questions (5 per topic = 25 questions, 3 adaptive levels,
 *    3 progressive hints each, SI units & g = 9.81 m/s^2)
 */
(function (global) {
  'use strict';

  var TOPICS = [
    {
      id: 'forces',
      icon: '↗',
      title: 'Forces and Equilibrium',
      shortDesc: 'Combine pushes and pulls using x/y parts and check if everything balances.',
      weakLabel: 'Revise: resultant forces & x/y components',
      concept: {
        explanation:
          'A force is a push or a pull with both size (in newtons, N) and direction. ' +
          'When several forces pull on one spot, we split each force into horizontal (x) and vertical (y) parts. ' +
          'Adding all x parts gives the net horizontal pull. Adding all y parts gives the net vertical pull. ' +
          'If both totals equal zero, the object is in equilibrium and stays still.',
        exampleTitle: 'Real-life example: Construction crane & tug-of-war',
        exampleText:
          'A crane hook has a heavy steel beam pulling down while two cables pull up and sideways. ' +
          'Like a balanced seesaw or tied tug-of-war, the hook stays steady only when the left/right and up/down pulls cancel out.',
        formulaPlain: 'Net pull = Total horizontal pull (x) combined with total vertical pull (y).',
        formulaSymbol: 'Rx = Σ Fx,   Ry = Σ Fy,   R = √(Rx² + Ry²)'
      }
    },
    {
      id: 'beams',
      icon: '▬',
      title: 'Beams (Supports & Loads)',
      shortDesc: 'Place loads on beams and see support reactions, shear force, and bending moments.',
      weakLabel: 'Revise: moments & beam diagrams',
      concept: {
        explanation:
          'A beam holds loads across a span and passes their weight safely into its supports. ' +
          'Supports push back upward (reactions) so the beam does not fall or spin. ' +
          'Shear force shows how strongly a load tries to slice the beam vertically at each spot. ' +
          'Bending moment shows how strongly the beam bends (sagging like a smile or hogging like a frown).',
        exampleTitle: 'Real-life example: Footbridge & seesaw',
        exampleText:
          'Think of a footbridge resting on two stone pillars, or a seesaw resting on its center stand. ' +
          'When a heavy person stands closer to one pillar, that pillar carries more of the weight.',
        formulaPlain: 'Moment = Force × perpendicular distance. Total upward push = Total downward load.',
        formulaSymbol: 'Σ Fy = 0,   Σ M = 0,   M = F × d (kN·m)'
      }
    },
    {
      id: 'incline',
      icon: '⊿',
      title: 'Inclined Plane & Friction',
      shortDesc: 'See gravity split along a slope and find out if friction can hold a block.',
      weakLabel: 'Revise: slope components & friction',
      concept: {
        explanation:
          'On a flat floor, weight pushes straight down and the floor pushes straight up. ' +
          'On a tilted ramp, weight splits into two jobs: one part pulls the block down the slope, and the other presses it into the ramp. ' +
          'Friction fights sliding along the surface, up to a limit set by roughness (μ) and normal force (N). ' +
          'If the downhill pull beats maximum friction, the block slides.',
        exampleTitle: 'Real-life example: Bicycle on a hill & wheelchair ramp',
        exampleText:
          'When you ride a bicycle up or down a steep street, your brakes use friction to stop the wheels from sliding. ' +
          'On wet roads, μ drops, so maximum friction shrinks and the bicycle needs more room to stop.',
        formulaPlain: 'Downhill pull fights maximum grip. Grip depends on surface roughness × normal push.',
        formulaSymbol: 'W∥ = m·g·sin θ,   N = m·g·cos θ,   fmax = μ·N'
      }
    },
    {
      id: 'projectile',
      icon: '⌒',
      title: 'Projectile Motion',
      shortDesc: 'Launch an object at any speed or angle and watch its curved flight path.',
      weakLabel: 'Revise: range, height & flight time',
      concept: {
        explanation:
          'A projectile moves in two separate ways at the same time: sideways and up-and-down. ' +
          'Sideways speed stays steady because nothing pulls left or right (ignoring air drag). ' +
          'Upward speed slows down due to gravity (g = 9.81 m/s²), stops at the peak, and speeds up coming down. ' +
          'Putting those two motions together creates a smooth curved arc.',
        exampleTitle: 'Real-life example: Kicking a football or garden hose arc',
        exampleText:
          'When a goalkeeper kicks a football at an angle, a low angle travels fast forward while a higher angle stays in the air longer. ' +
          'A 45° kick balances height and forward speed for the longest distance on flat ground.',
        formulaPlain: 'Distance traveled = steady sideways speed × total time in the air.',
        formulaSymbol: 'T = (2·v₀·sin θ) / g,   Hmax = (v₀·sin θ)² / (2g),   R = v₀²·sin(2θ) / g'
      }
    },
    {
      id: 'pulley',
      icon: '⊙',
      title: 'Pulley & Connected Bodies',
      shortDesc: 'Compare two hanging masses on a pulley to find acceleration and rope tension.',
      weakLabel: 'Revise: pulley acceleration & tension',
      concept: {
        explanation:
          'Two masses tied by one light rope over a smooth pulley must move at the same speed. ' +
          'The heavier weight wins the tug-of-war and moves down while pulling the lighter mass up. ' +
          'The difference in their weights drives the motion, while the combined mass resists speeding up. ' +
          'Tension is the steady pull inside the rope, sitting between the two weights.',
        exampleTitle: 'Real-life example: Elevator counterweight & water well bucket',
        exampleText:
          'An elevator uses a heavy counterweight hanging on the other side of a pulley cable. ' +
          'Because the counterweight balances most of the car weight, the motor needs much less effort to lift people.',
        formulaPlain: 'Acceleration = (Weight difference) ÷ (Total mass). Tension pulls both blocks equally.',
        formulaSymbol: 'a = (|m₁ − m₂| · g) / (m₁ + m₂),   T = (2·m₁·m₂·g) / (m₁ + m₂)'
      }
    }
  ];

  var QUIZZES = {
    forces: [
      {
        id: 'forces-1',
        difficulty: 1,
        prompt: 'Two forces act along the same line: 10 N pulling right (+x) and 4 N pulling left (-x). What is the resultant force?',
        options: ['6 N to the right', '14 N to the right', '6 N to the left', '40 N to the right'],
        correctIndex: 0,
        hints: [
          'Opposite directions cancel part of each other out.',
          'Subtract the smaller pull from the larger pull: 10 N − 4 N.',
          'Full solution: Rx = +10 N + (−4 N) = +6 N. Positive x means 6 N to the right.'
        ],
        encouragement: 'Great! Opposite forces subtract, and the larger force sets the direction.'
      },
      {
        id: 'forces-2',
        difficulty: 1,
        prompt: 'A ring is pulled right with 20 N (0°) and pulled left with 20 N (180°). Is the ring in equilibrium?',
        options: [
          'Yes, because the net force is 0 N',
          'No, because the net force is 40 N',
          'No, because the forces act in opposite ways',
          'Cannot tell without knowing the mass'
        ],
        correctIndex: 0,
        hints: [
          'Equilibrium means all pushes and pulls cancel out.',
          'Add the horizontal parts: +20 N + (−20 N) = ?',
          'Full solution: Rx = 20 − 20 = 0 N and Ry = 0 N. Since R = 0 N, the ring is in equilibrium.'
        ],
        encouragement: 'Spot on! Equal and opposite forces cancel to 0 N, giving equilibrium.'
      },
      {
        id: 'forces-3',
        difficulty: 2,
        prompt: 'A 10 N force pulls at 60° above the +x axis. What is its horizontal (x) component? (cos 60° = 0.5)',
        options: ['5.0 N', '8.66 N', '10.0 N', '2.5 N'],
        correctIndex: 0,
        hints: [
          'The horizontal part uses cosine of the angle from the x-axis.',
          'Use Fx = F · cos(θ) = 10 N × cos(60°).',
          'Full solution: Fx = 10 × 0.5 = 5.0 N.'
        ],
        encouragement: 'Nice work! Cosine gives the side next to the angle (horizontal x).'
      },
      {
        id: 'forces-4',
        difficulty: 2,
        prompt: 'Two perpendicular forces act on a bracket: 30 N along +x and 40 N along +y. What is the magnitude of the resultant force?',
        options: ['50 N', '70 N', '10 N', '35 N'],
        correctIndex: 0,
        hints: [
          'Perpendicular forces form a right triangle.',
          'Use Pythagoras: R = √(Rx² + Ry²) = √(30² + 40²).',
          'Full solution: R = √(900 + 1600) = √2500 = 50 N.'
        ],
        encouragement: 'Well done! A 3-4-5 right triangle scales cleanly to 30-40-50 N.'
      },
      {
        id: 'forces-5',
        difficulty: 3,
        prompt: 'The net force on a hook has Rx = 12 N and Ry = 5 N. What magnitude must a single balancing force (equilibrant) have?',
        options: ['13 N', '17 N', '7 N', '60 N'],
        correctIndex: 0,
        hints: [
          'The balancing force must have the exact same size as the resultant, in the opposite direction.',
          'First find R = √(12² + 5²).',
          'Full solution: R = √(144 + 25) = √169 = 13 N. So the equilibrant is 13 N opposite to R.'
        ],
        encouragement: 'Excellent! Finding the resultant first tells you the exact size needed to balance it.'
      }
    ],

    beams: [
      {
        id: 'beams-1',
        difficulty: 1,
        prompt: 'A 6 m simply supported beam carries one 20 kN load right in the middle (x = 3 m). What is the left support reaction RA?',
        options: ['10 kN', '20 kN', '5 kN', '60 kN'],
        correctIndex: 0,
        hints: [
          'The load is right in the middle, so both supports share it equally.',
          'Divide the 20 kN load equally between support A and support B.',
          'Full solution: By symmetry, RA = RB = 20 kN / 2 = 10 kN.'
        ],
        encouragement: 'You got it! Symmetric loads split evenly between the two supports.'
      },
      {
        id: 'beams-2',
        difficulty: 1,
        prompt: 'A cantilever beam is fixed at a wall on the left and holds one 15 kN downward load at its tip (4 m away). What is the upward reaction RA at the wall?',
        options: ['15 kN', '60 kN', '3.75 kN', '0 kN'],
        correctIndex: 0,
        hints: [
          'Vertical forces must balance: total up = total down.',
          'Only one support (the wall) holds up the entire 15 kN load.',
          'Full solution: Σ Fy = 0 → RA − 15 kN = 0 → RA = 15 kN upward.'
        ],
        encouragement: 'Nice! In a cantilever, the single fixed wall carries 100% of the vertical load.'
      },
      {
        id: 'beams-3',
        difficulty: 2,
        prompt: 'In that same 4 m cantilever with a 15 kN load at the tip, what is the size of the bending moment at the fixed wall?',
        options: ['60 kN·m', '15 kN·m', '3.75 kN·m', '30 kN·m'],
        correctIndex: 0,
        hints: [
          'Moment equals force multiplied by distance from the wall.',
          'Multiply 15 kN by the 4 m lever arm.',
          'Full solution: M = 15 kN × 4 m = 60 kN·m (hogging moment at the wall).'
        ],
        encouragement: 'Great! A load farther from the wall has a bigger lever arm and creates more bending.'
      },
      {
        id: 'beams-4',
        difficulty: 2,
        prompt: 'A 10 m simply supported beam has a 30 kN point load at x = 2 m from the left pin A. What is the right support reaction RB?',
        options: ['6 kN', '24 kN', '15 kN', '30 kN'],
        correctIndex: 0,
        hints: [
          'Take moments about left support A so RA disappears from the equation.',
          'Clockwise moment of load = Counterclockwise moment of RB: 30 × 2 = RB × 10.',
          'Full solution: RB = (30 kN × 2 m) / 10 m = 60 / 10 = 6 kN.'
        ],
        encouragement: 'Well done! Because the load is close to A, support B only carries 6 kN (and A carries 24 kN).'
      },
      {
        id: 'beams-5',
        difficulty: 3,
        prompt: 'A 6 m simply supported beam carries a uniform distributed load (UDL) of 4 kN/m across the entire 6 m span. What is the maximum bending moment at the center?',
        options: ['18 kN·m', '24 kN·m', '12 kN·m', '36 kN·m'],
        correctIndex: 0,
        hints: [
          'Total load = 4 × 6 = 24 kN, so each support reaction is 12 kN.',
          'You can use Mmax = w·L² / 8, or find moment at x = 3 m: RA·3 − (w·3)·(1.5).',
          'Full solution: Mmax = (4 × 6²) / 8 = 144 / 8 = 18 kN·m.'
        ],
        encouragement: 'Awesome! Both the left-cut moment method and wL²/8 give 18 kN·m.'
      }
    ],

    incline: [
      {
        id: 'incline-1',
        difficulty: 1,
        prompt: 'A 10 kg block sits on a flat horizontal floor (θ = 0°). Using g = 9.81 m/s², what is the normal force N pushing up on the block?',
        options: ['98.1 N', '10 N', '0 N', '9.81 N'],
        correctIndex: 0,
        hints: [
          'On a flat floor, normal force equals the full weight of the block.',
          'Weight W = m × g = 10 kg × 9.81 m/s².',
          'Full solution: N = 10 × 9.81 × cos(0°) = 98.1 × 1 = 98.1 N.'
        ],
        encouragement: 'Right! Weight in newtons is mass in kg multiplied by g = 9.81 m/s².'
      },
      {
        id: 'incline-2',
        difficulty: 1,
        prompt: 'As you tilt a ramp steeper (from 10° up to 30°), what happens to the normal force N pressing the block into the ramp?',
        options: [
          'It decreases',
          'It increases',
          'It stays the exact same',
          'It becomes negative'
        ],
        correctIndex: 0,
        hints: [
          'Think about a vertical wall (90°): the block barely presses against it.',
          'Normal force is N = m·g·cos(θ), and cos(θ) gets smaller as θ rises from 0° to 90°.',
          'Full solution: As θ increases, cos(θ) drops, so N = m·g·cos(θ) decreases.'
        ],
        encouragement: 'Good intuition! Steeper ramps reduce normal force and therefore reduce friction grip.'
      },
      {
        id: 'incline-3',
        difficulty: 2,
        prompt: 'A block presses onto a slope with normal force N = 100 N. If the coefficient of friction is μ = 0.25, what is the maximum friction force fmax?',
        options: ['25 N', '400 N', '75 N', '125 N'],
        correctIndex: 0,
        hints: [
          'Maximum friction depends on roughness (μ) and normal push (N).',
          'Multiply μ × N = 0.25 × 100 N.',
          'Full solution: fmax = μ · N = 0.25 × 100 N = 25 N.'
        ],
        encouragement: 'Spot on! μ is a fraction of the normal force that friction can match.'
      },
      {
        id: 'incline-4',
        difficulty: 2,
        prompt: 'On a ramp, the downhill pull is 30 N, while maximum friction is 45 N. Does the block slide, and how big is the actual friction force right now?',
        options: [
          'Stays still; actual friction is 30 N',
          'Stays still; actual friction is 45 N',
          'Slides down; actual friction is 15 N',
          'Slides down; actual friction is 30 N'
        ],
        correctIndex: 0,
        hints: [
          'Static friction only pushes as hard as needed to stop motion, up to fmax.',
          'Since 45 N grip is bigger than 30 N pull, the block stays still.',
          'Full solution: Because 30 N ≤ 45 N, it stays still. Equilibrium along the slope gives f = W∥ = 30 N.'
        ],
        encouragement: 'Great insight! Static friction matches the pull (30 N), not the full 45 N limit.'
      },
      {
        id: 'incline-5',
        difficulty: 3,
        prompt: 'A 10 kg block sits on a 30° ramp (sin 30° = 0.500, cos 30° ≈ 0.866) with μ = 0.20 and g = 9.81 m/s². Does it slide?',
        options: [
          'Yes, because downhill pull (49.05 N) > max friction (16.99 N)',
          'No, because max friction (49.05 N) > downhill pull (16.99 N)',
          'No, because the angle is under 45°',
          'Yes, because normal force is 0 N'
        ],
        correctIndex: 0,
        hints: [
          'Compare W∥ = m·g·sin(30°) against fmax = μ·m·g·cos(30°).',
          'W∥ = 98.1 × 0.5 = 49.05 N. Normal N = 98.1 × 0.866 ≈ 84.95 N.',
          'Full solution: fmax = 0.20 × 84.95 ≈ 16.99 N. Since 49.05 N > 16.99 N, the block slides down.'
        ],
        encouragement: 'Excellent calculation! Even at 30°, low friction (0.20) cannot hold the block.'
      }
    ],

    projectile: [
      {
        id: 'projectile-1',
        difficulty: 1,
        prompt: 'Ignoring air drag, what happens to the horizontal speed (vx) of a thrown ball during its flight?',
        options: [
          'It stays constant the whole time',
          'It drops to 0 m/s at the top',
          'It speeds up as the ball falls',
          'It turns negative halfway through'
        ],
        correctIndex: 0,
        hints: [
          'Ask yourself: does gravity pull sideways or straight down?',
          'Gravity only pulls downward (vertical), so there is zero horizontal acceleration.',
          'Full solution: With no horizontal force, ax = 0 m/s², so vx stays constant.'
        ],
        encouragement: 'Yes! Separating horizontal (steady) and vertical (gravity) motion makes projectiles simple.'
      },
      {
        id: 'projectile-2',
        difficulty: 1,
        prompt: 'At the very highest point of a curved projectile path, what is the vertical velocity vy?',
        options: ['0 m/s', '9.81 m/s', 'Equal to initial speed v₀', 'Half of v₀'],
        correctIndex: 0,
        hints: [
          'Before turning around to fall downward, the ball pauses rising for one instant.',
          'At the peak, upward motion stops so vy switches from positive to negative.',
          'Full solution: At maximum height, vertical velocity vy = 0 m/s (though vx is still moving!).'
        ],
        encouragement: 'Right! vy = 0 m/s at the top is the key trick for finding maximum height.'
      },
      {
        id: 'projectile-3',
        difficulty: 2,
        prompt: 'A ball is thrown straight up (90°) with speed v₀ = 19.62 m/s. Using g = 9.81 m/s², what is the total time of flight T?',
        options: ['4.0 s', '2.0 s', '1.0 s', '9.81 s'],
        correctIndex: 0,
        hints: [
          'Time to reach the top is t_up = v₀y / g, and total flight time is twice that.',
          'Compute T = (2 × 19.62 × sin 90°) / 9.81.',
          'Full solution: t_up = 19.62 / 9.81 = 2.0 s. Going up and back down takes T = 2 × 2.0 = 4.0 s.'
        ],
        encouragement: 'Clean! Notice 19.62 is exactly 2 × 9.81, giving 2 s up and 2 s down.'
      },
      {
        id: 'projectile-4',
        difficulty: 2,
        prompt: 'On flat ground with the same launch speed v₀, which launch angle gives the largest horizontal range R?',
        options: ['45°', '30°', '60°', '90°'],
        correctIndex: 0,
        hints: [
          'Range uses R = v₀² · sin(2θ) / g.',
          'The sine function reaches its maximum value of 1 when its input angle is 90°.',
          'Full solution: Set 2θ = 90°, which gives θ = 45° for maximum range.'
        ],
        encouragement: 'Great! 45° balances forward speed and airtime evenly.'
      },
      {
        id: 'projectile-5',
        difficulty: 3,
        prompt: 'A stone is launched at v₀ = 20 m/s and angle θ = 30° (sin 30° = 0.5). Using g = 9.81 m/s², what is its maximum height Hmax?',
        options: ['5.10 m', '10.19 m', '20.39 m', '2.55 m'],
        correctIndex: 0,
        hints: [
          'Only the vertical part of speed lifts the stone upward: v₀y = v₀ · sin(30°).',
          'v₀y = 20 × 0.5 = 10 m/s. Now use Hmax = v₀y² / (2g).',
          'Full solution: Hmax = 10² / (2 × 9.81) = 100 / 19.62 ≈ 5.10 m.'
        ],
        encouragement: 'Well done! Using only v₀y keeps height calculations clear and simple.'
      }
    ],

    pulley: [
      {
        id: 'pulley-1',
        difficulty: 1,
        prompt: 'Two equal masses of 10 kg each hang over a smooth frictionless pulley. What is the acceleration of the masses?',
        options: ['0 m/s²', '9.81 m/s²', '4.91 m/s²', '1.0 m/s²'],
        correctIndex: 0,
        hints: [
          'Does either side pull harder than the other?',
          'Use a = (|m₁ − m₂| · g) / (m₁ + m₂) with m₁ = m₂ = 10 kg.',
          'Full solution: a = (|10 − 10| × 9.81) / 20 = 0 / 20 = 0 m/s². They stay balanced.'
        ],
        encouragement: 'Exact! Equal weights create equal pulls, so nothing speeds up.'
      },
      {
        id: 'pulley-2',
        difficulty: 1,
        prompt: 'Left mass m₁ = 12 kg and right mass m₂ = 8 kg hang from a smooth pulley. Which way does m₁ move?',
        options: [
          'm₁ moves downward (and m₂ moves upward)',
          'm₁ moves upward (and m₂ moves downward)',
          'Both stay still',
          'Both move downward together'
        ],
        correctIndex: 0,
        hints: [
          'Compare which mass is heavier.',
          'Since 12 kg > 8 kg, gravity pulls harder on the left side.',
          'Full solution: The heavier mass m₁ (12 kg) accelerates downward, pulling m₂ (8 kg) upward.'
        ],
        encouragement: 'You got it! The heavier mass always leads the motion downward.'
      },
      {
        id: 'pulley-3',
        difficulty: 2,
        prompt: 'Two equal 5 kg masses hang at rest over a pulley (g = 9.81 m/s²). What is the tension T in the rope?',
        options: ['49.05 N', '98.10 N', '0 N', '24.53 N'],
        correctIndex: 0,
        hints: [
          'Since nothing is accelerating, the rope holds up the full weight of one 5 kg mass.',
          'Calculate weight W = 5 kg × 9.81 m/s² (do NOT add both weights together!).',
          'Full solution: T = m · g = 5 × 9.81 = 49.05 N.'
        ],
        encouragement: 'Great! Students often accidentally double the tension, so remembering one side’s FBD helps.'
      },
      {
        id: 'pulley-4',
        difficulty: 2,
        prompt: 'Masses m₁ = 6 kg and m₂ = 4 kg hang on a smooth pulley (g = 9.81 m/s²). What is the acceleration a?',
        options: ['1.96 m/s²', '9.81 m/s²', '4.91 m/s²', '0.98 m/s²'],
        correctIndex: 0,
        hints: [
          'Net driving pull comes from the difference (6 − 4) kg, moving a total mass of (6 + 4) kg.',
          'Use a = ((6 − 4) / (6 + 4)) × 9.81.',
          'Full solution: a = (2 / 10) × 9.81 = 0.2 × 9.81 = 1.962 ≈ 1.96 m/s².'
        ],
        encouragement: 'Nice math! Notice how dividing by total mass (10 kg) shrinks the acceleration below g.'
      },
      {
        id: 'pulley-5',
        difficulty: 3,
        prompt: 'For the same pulley with m₁ = 6 kg and m₂ = 4 kg (g = 9.81 m/s²), what is the rope tension T?',
        options: ['47.09 N', '58.86 N', '39.24 N', '98.10 N'],
        correctIndex: 0,
        hints: [
          'Tension must be smaller than m₁g (58.86 N) and larger than m₂g (39.24 N).',
          'Use T = (2 · m₁ · m₂ · g) / (m₁ + m₂) = (2 × 6 × 4 × 9.81) / 10.',
          'Full solution: T = (48 / 10) × 9.81 = 4.8 × 9.81 = 47.088 ≈ 47.09 N.'
        ],
        encouragement: 'Spot on! Notice 47.09 N sits neatly between 39.24 N and 58.86 N.'
      }
    ]
  };

  global.MECHLAB_DATA = {
    TOPICS: TOPICS,
    QUIZZES: QUIZZES
  };
})(window);
