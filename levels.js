window.HYDRO_LEVELS = [
  {
    id: 1, name: "First Canal", pressure: "1X", optimalTaps: 6,
    winScience: "Sealed hydraulic channels direct gravity-fed water cleanly without pressure loss.",
    failScience: "Any open pipe end or misaligned bend leaks water straight out into the canyon!",
    cells: {
      "0,0": { type:"inlet", out:"S", p:1 },
      "1,0": { type:"straight", rot:1, maxP:2 },
      "1,1": { type:"town", label:"TOWN" },
      "2,0": { type:"elbow", rot:3, maxP:2 },
      "2,1": { type:"straight", rot:0, maxP:2 },
      "2,2": { type:"elbow", rot:1, maxP:2 },
      "2,3": { type:"town", label:"TOWN" },
      "3,1": { type:"town", label:"TOWN" },
      "3,2": { type:"elbow", rot:3, maxP:2 },
      "3,3": { type:"turbine", label:"1X", maxP:1 }
    }
  },
  {
    id: 2, name: "Snake Around Town", pressure: "1X", optimalTaps: 10,
    winScience: "Engineers wind aqueducts around urban zones using 90° elbows to preserve steady flow.",
    failScience: "A single misrotated elbow sends stormwater flooding into nearby towns or mudslides!",
    cells: {
      "0,1": { type:"inlet", out:"S", p:1 },
      "1,1": { type:"elbow", rot:2, maxP:2 },
      "1,2": { type:"straight", rot:0, maxP:2 },
      "1,3": { type:"elbow", rot:1, maxP:2 },
      "2,1": { type:"town", label:"TOWN" },
      "2,2": { type:"mud", label:"MUD" },
      "2,3": { type:"straight", rot:1, maxP:2 },
      "3,3": { type:"elbow", rot:2, maxP:2 },
      "3,2": { type:"straight", rot:0, maxP:2 },
      "3,1": { type:"elbow", rot:0, maxP:2 },
      "4,0": { type:"town", label:"TOWN" },
      "4,1": { type:"elbow", rot:3, maxP:2 },
      "4,2": { type:"turbine", label:"1X", maxP:1 }
    }
  },
  {
    id: 3, name: "The Pressure Split", pressure: "2X", optimalTaps: 9,
    winScience: "Splitting a 2X surge across two parallel T-branches halves pressure so 1X Wood pipes survive!",
    failScience: "2X surges blow out weak 1X Wood pipes unless you split the stream into two gentle 1X lines.",
    cells: {
      "0,1": { type:"inlet", out:"S", p:2 },
      "1,1": { type:"tee", rot:1, maxP:2 },
      "1,0": { type:"elbow", rot:0, maxP:2 },
      "2,0": { type:"straight", rot:1, maxP:1, mat:"wood" },
      "3,0": { type:"elbow", rot:3, maxP:2 },
      "3,1": { type:"turbine", label:"1X", maxP:1 },
      "2,1": { type:"town", label:"TOWN" },
      "1,2": { type:"straight", rot:0, maxP:2 },
      "1,3": { type:"elbow", rot:1, maxP:2 },
      "2,3": { type:"straight", rot:1, maxP:1, mat:"wood" },
      "3,3": { type:"elbow", rot:2, maxP:2 },
      "3,2": { type:"reservoir", label:"TANK", maxP:1 }
    }
  },
  {
    id: 4, name: "Steel Routing", pressure: "2X", optimalTaps: 11,
    winScience: "Reinforced Steel pipes withstand high hydrostatic pressure (P = ρgh) on sharp turns!",
    failScience: "2X storm pressure destroys unreinforced lines—keep high-volume flow inside Steel!",
    cells: {
      "0,0": { type:"inlet", out:"S", p:2 },
      "1,0": { type:"elbow", rot:3, maxP:2, mat:"steel" },
      "1,1": { type:"straight", rot:0, maxP:2, mat:"steel" },
      "1,2": { type:"elbow", rot:1, maxP:2, mat:"steel" },
      "1,3": { type:"straight", rot:1, maxP:1, mat:"wood", fixed:true },
      "2,2": { type:"elbow", rot:2, maxP:2, mat:"steel" },
      "2,1": { type:"straight", rot:0, maxP:2, mat:"steel" },
      "2,0": { type:"elbow", rot:0, maxP:2, mat:"steel" },
      "2,3": { type:"town", label:"TOWN" },
      "3,0": { type:"straight", rot:1, maxP:2, mat:"steel" },
      "3,1": { type:"town", label:"TOWN" },
      "3,2": { type:"town", label:"TOWN" },
      "4,0": { type:"elbow", rot:3, maxP:2, mat:"steel" },
      "4,1": { type:"straight", rot:0, maxP:2, mat:"steel" },
      "4,2": { type:"turbine", label:"MEGA 2X", maxP:2, mat:"steel" },
      "4,3": { type:"town", label:"TOWN" }
    }
  },
  {
    id: 5, name: "Overpass Bridge", pressure: "1X+1X", optimalTaps: 10,
    winScience: "A hydraulic overpass bridge lets two independent pipes cross without mixing pressure!",
    failScience: "Keep both storm streams aligned through the Overpass Bridge without hitting hazards.",
    cells: {
      "0,1": { type:"inlet", out:"S", p:1 },
      "1,1": { type:"straight", rot:1, maxP:1 },
      "2,1": { type:"cross", maxP:2, fixed:true },
      "3,1": { type:"elbow", rot:3, maxP:1 },
      "3,2": { type:"elbow", rot:1, maxP:1 },
      "4,2": { type:"turbine", label:"1X", maxP:1 },
      "0,3": { type:"inlet", out:"S", p:1 },
      "1,3": { type:"elbow", rot:1, maxP:1 },
      "1,2": { type:"elbow", rot:0, maxP:1 },
      "2,2": { type:"elbow", rot:2, maxP:1 },
      "2,0": { type:"elbow", rot:0, maxP:1 },
      "3,0": { type:"straight", rot:1, maxP:1 },
      "4,0": { type:"reservoir", label:"TANK", maxP:1 },
      "1,0": { type:"town", label:"TOWN" },
      "4,1": { type:"town", label:"TOWN" },
      "3,3": { type:"mud", label:"MUD" }
    }
  },
  {
    id: 6, name: "Diamond Split & Merge", pressure: "2X", optimalTaps: 9,
    winScience: "Splitting 2X around a town through Wood pipes and merging into Steel restores full 2X output!",
    failScience: "Remember to aim both 1X branches cleanly into the Steel Funnel so it powers the 2X Mega Turbine.",
    cells: {
      "0,1": { type:"inlet", out:"S", p:2 },
      "1,1": { type:"tee", rot:1, maxP:2 },
      "1,0": { type:"elbow", rot:0, maxP:1 },
      "2,0": { type:"straight", rot:1, maxP:1, mat:"wood" },
      "3,0": { type:"elbow", rot:3, maxP:1 },
      "1,2": { type:"elbow", rot:1, maxP:1 },
      "2,2": { type:"straight", rot:1, maxP:1, mat:"wood" },
      "3,2": { type:"elbow", rot:2, maxP:1 },
      "2,1": { type:"town", label:"TOWN" },
      "3,1": { type:"junction", maxP:2, mat:"steel", fixed:true },
      "4,1": { type:"turbine", label:"MEGA 2X", maxP:2, mat:"steel" }
    }
  },
  {
    id: 7, name: "Crossroad Surge", pressure: "2X", optimalTaps: 10,
    winScience: "Combining T-splitters with Overpass Bridges lets engineers route split lines anywhere on a grid!",
    failScience: "Don't forget to power BOTH the Turbine and the Tank cleanly without leaking at the bridge.",
    cells: {
      "0,2": { type:"inlet", out:"S", p:2 },
      "1,2": { type:"tee", rot:1, maxP:2 },
      "1,1": { type:"elbow", rot:0, maxP:1 },
      "2,1": { type:"straight", rot:1, maxP:1, mat:"wood" },
      "3,1": { type:"cross", maxP:2, fixed:true },
      "4,1": { type:"elbow", rot:3, maxP:1 },
      "4,2": { type:"reservoir", label:"TANK", maxP:1 },
      "1,3": { type:"elbow", rot:1, maxP:1 },
      "2,3": { type:"straight", rot:1, maxP:1, mat:"wood" },
      "3,3": { type:"elbow", rot:2, maxP:1 },
      "3,2": { type:"straight", rot:0, maxP:1 },
      "3,0": { type:"turbine", label:"1X", maxP:1 },
      "2,2": { type:"town", label:"TOWN" },
      "2,0": { type:"mud", label:"MUD" },
      "4,0": { type:"town", label:"TOWN" }
    }
  },
  {
    id: 8, name: "Twin Storm Finale", pressure: "2X+1X", optimalTaps: 10,
    winScience: "Master Hydraulics: Simultaneous flow splitting, overpass bridging, and pressure recombination!",
    failScience: "Route the 2X diamond cleanly into the bottom Mega Turbine while bridging the 1X stream to the center!",
    cells: {
      "0,1": { type:"inlet", out:"S", p:2 },
      "1,1": { type:"tee", rot:1, maxP:2 },
      "1,0": { type:"elbow", rot:0, maxP:1 },
      "2,0": { type:"straight", rot:1, maxP:1, mat:"wood" },
      "3,0": { type:"elbow", rot:3, maxP:1 },
      "1,2": { type:"elbow", rot:1, maxP:1 },
      "2,2": { type:"cross", maxP:2, fixed:true },
      "3,2": { type:"elbow", rot:2, maxP:1 },
      "3,1": { type:"junction", maxP:2, mat:"steel", fixed:true },
      "4,1": { type:"turbine", label:"MEGA 2X", maxP:2, mat:"steel" },
      "0,3": { type:"inlet", out:"S", p:1 },
      "1,3": { type:"straight", rot:1, maxP:1 },
      "2,3": { type:"elbow", rot:2, maxP:1 },
      "2,1": { type:"turbine", label:"CORE 1X", maxP:1 },
      "0,2": { type:"town", label:"TOWN" },
      "4,0": { type:"town", label:"TOWN" },
      "3,3": { type:"mud", label:"MUD" },
      "4,3": { type:"town", label:"TOWN" }
    }
  }
];
// END OF LEVELS