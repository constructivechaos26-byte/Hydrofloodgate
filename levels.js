window.HYDRO_LEVELS = [
  {
    id: 1, name: "First Flood", pressure: 1, optimalTaps: 1,
    winScience: "Gravity pulls water downward, while angled gates redirect momentum safely sideways.",
    failScience: "Uncontrolled floodwater follows the steepest open path straight into low-lying towns!",
    cells: {
      "0,1": { type: "inlet", pressure: 1 },
      "1,1": { type: "gate", dir: "down", maxP: 2 },
      "2,1": { type: "pipe_v", maxP: 2 },
      "3,1": { type: "town", label: "TOWN" },
      "1,2": { type: "corner_dr", maxP: 2 },
      "2,2": { type: "pipe_v", maxP: 2 },
      "3,2": { type: "turbine", label: "TURBINE", maxP: 1 }
    }
  },
  {
    id: 2, name: "Mud Trap Detour", pressure: 1, optimalTaps: 2,
    winScience: "Civil engineers route canals around unstable mudslides before reaching hydroelectric turbines.",
    failScience: "Water mixed with loose soil creates mudslides or floods populated areas when a gate points wrong.",
    cells: {
      "0,1": { type: "inlet", pressure: 1 },
      "1,1": { type: "gate", dir: "down", maxP: 2 },
      "2,1": { type: "pipe_v", maxP: 2 },
      "3,1": { type: "town", label: "TOWN" },
      "1,2": { type: "gate", dir: "right", maxP: 2 },
      "1,3": { type: "mud", label: "MUD" },
      "2,2": { type: "pipe_v", maxP: 2 },
      "3,2": { type: "turbine", label: "TURBINE", maxP: 1 }
    }
  },
  {
    id: 3, name: "Pressure Surge", pressure: 2, optimalTaps: 2,
    winScience: "Splitting one 2X surge into two 1X channels cuts pipe pressure in half so standard walls hold!",
    failScience: "Double storm pressure (2X) exceeds weak 1X wood limits unless you split the flow or avoid it.",
    cells: {
      "0,0": { type: "inlet", pressure: 2 },
      "1,0": { type: "gate", dir: "down", maxP: 2 },
      "2,0": { type: "pipe_v", maxP: 2 },
      "3,0": { type: "town", label: "TOWN" },
      "1,1": { type: "gate", dir: "down", maxP: 2 },
      "2,1": { type: "pipe_v", maxP: 1, material: "wood" },
      "1,2": { type: "splitter", maxP: 2 },
      "2,2": { type: "pipe_v", maxP: 1 },
      "3,2": { type: "reservoir", label: "TANK", maxP: 1 },
      "1,3": { type: "corner_dr", maxP: 1 },
      "2,3": { type: "pipe_v", maxP: 1 },
      "3,3": { type: "turbine", label: "MINI", maxP: 1 }
    }
  },
  {
    id: 4, name: "Steel vs. Wood", pressure: 2, optimalTaps: 3,
    winScience: "Reinforced steel spillways handle high hydrostatic pressure (P = ρgh) without bursting!",
    failScience: "High-pressure 2X water destroys weak 1X wood pipes—always route surges through Steel!",
    cells: {
      "0,0": { type: "inlet", pressure: 2 },
      "1,0": { type: "gate", dir: "down", maxP: 2 },
      "2,0": { type: "pipe_v", maxP: 2 },
      "3,0": { type: "town", label: "TOWN 1" },
      "1,1": { type: "gate", dir: "right", maxP: 2 },
      "1,2": { type: "pipe_h", maxP: 1, material: "wood" },
      "2,1": { type: "gate", dir: "right", maxP: 2, material: "steel" },
      "2,2": { type: "pipe_h", maxP: 2 },
      "2,3": { type: "corner_dr", maxP: 2 },
      "3,3": { type: "town", label: "TOWN 2" },
      "3,1": { type: "turbine", label: "MEGA", maxP: 2, material: "steel" }
    }
  },
  {
    id: 5, name: "Split & Recombine", pressure: 2, optimalTaps: 3,
    winScience: "Flow continuity! Splitting 2X into two 1X pipes and merging at a Steel Junction restores full 2X power.",
    failScience: "Even split 1X streams still carry full flood danger if aimed at towns or unreinforced pipes!",
    cells: {
      "0,0": { type: "inlet", pressure: 2 },
      "1,0": { type: "gate", dir: "down", maxP: 2 },
      "2,0": { type: "pipe_v", maxP: 2 },
      "3,0": { type: "town", label: "TOWN 1" },
      "1,1": { type: "gate", dir: "down", maxP: 2 },
      "2,1": { type: "pipe_v", maxP: 1, material: "wood" },
      "1,2": { type: "splitter", maxP: 2 },
      "2,2": { type: "gate", dir: "down", maxP: 1 },
      "3,2": { type: "town", label: "TOWN 2" },
      "1,3": { type: "corner_dr", maxP: 1 },
      "2,3": { type: "junction", maxP: 2, material: "steel" },
      "3,3": { type: "turbine", label: "MEGA", maxP: 2, material: "steel" }
    }
  }
];
// END OF LEVELS