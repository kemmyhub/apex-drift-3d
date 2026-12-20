const TRACK_CATALOG = [
    {
        id: "neon-coast",
        name: "NEON COAST",
        location: "Grand Prix Circuit",
        description: "A sunlit coastal festival circuit with long sweepers, ocean air and a fast promenade.",
        roadWidth: 24,
        groundColor: 0x315542,
        skyColor: 0x8aa6b0,
        fogColor: 0x9bafb3,
        fogDensity: 0.00055,
        treeColor: 0x2c6b47,
        points: [[0,0,0],[0,0,-140],[45,0,-240],[165,0,-260],[250,0,-190],[230,0,-85],[145,0,-45],[155,0,55],[255,0,115],[235,0,225],[115,0,255],[25,0,195],[-15,0,110]]
    },
    {
        id: "alpine-pass",
        name: "ALPINE PASS",
        location: "Alpine Loop Circuit",
        description: "A high-altitude mountain pass with pine forests, cold air and technical switchbacks.",
        roadWidth: 22,
        groundColor: 0x394e45,
        skyColor: 0x9eb5c2,
        fogColor: 0x9eb6c0,
        fogDensity: 0.00072,
        treeColor: 0x315b48,
        points: [[0,0,0],[55,0,-95],[155,0,-155],[245,0,-115],[265,0,-15],[205,0,65],[95,0,75],[40,0,145],[-55,0,220],[-175,0,205],[-245,0,120],[-185,0,20],[-85,0,-35]]
    },
    {
        id: "desert-run",
        name: "DESERT RUN",
        location: "Redline Desert Circuit",
        description: "A sun-baked desert speedway with rolling dunes, huge braking zones and open horizons.",
        roadWidth: 26,
        groundColor: 0x9b7042,
        skyColor: 0xe1b487,
        fogColor: 0xd5ad82,
        fogDensity: 0.00058,
        treeColor: 0x7a7844,
        points: [[0,0,0],[-80,0,-125],[-195,0,-175],[-285,0,-95],[-260,0,35],[-155,0,110],[-35,0,95],[95,0,155],[225,0,205],[295,0,115],[245,0,-20],[155,0,-95],[75,0,-45]]
    }
];

function getTrackConfig(trackId) {
    return TRACK_CATALOG.find(track => track.id === trackId) || TRACK_CATALOG[0];
}

export { TRACK_CATALOG, getTrackConfig };
