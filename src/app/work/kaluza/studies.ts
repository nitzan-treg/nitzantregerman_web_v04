// Accessible descriptions for the study players.
export const studies = [
  {
    id: "waves", title: "waves",
    description: "Rows of hexagons travel along a wave. As the gaps close, the same curve becomes a continuous band of glass.",
  },
  {
    id: "refraction", title: "refraction",
    description: "A turning prism splits white light into colour. A spiral of repeating facets carries the colour across the frame.",
  },
  {
    id: "fold", title: "folding glass",
    description: "A folded shell opens into a flat disc. A moving highlight traces the same fold in glass.",
  },
  {
    id: "multiplication", title: "multiplication",
    description: "Four hand-animated discs divide. After frame 50, a particle simulation takes over and grows to 70,049 points.",
  },
  {
    id: "currents", title: "currents",
    description: "Each disc turns to follow its velocity. Seen up close, a change in direction travels across the group like a ripple.",
  },
  {
    id: "flock", title: "flock",
    description: "Six points of attraction draw the flock together. Differences in drag let neighbouring discs slip past each other.",
  },
  {
    id: "ribbon", title: "ribbon",
    description: "A mask moves along a spiral. Behind it, the gaps between discs close and the pieces fuse into a ribbon.",
  },
  {
    id: "weave", title: "weaving",
    description: "Four strips twist around a common axis. Follow the last camera move as the particles give way to clay and then to glass.",
  },
  {
    id: "harmony", title: "golden ratio",
    description: "Kaluza asked for the golden ratio. We explored it in the curves of a shell and brought three spiralling arms together for the final shot.",
  },
] as const;

export type Study = (typeof studies)[number];
