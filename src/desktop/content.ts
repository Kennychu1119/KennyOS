import moddingSide from '../assets/modding-600lt-side.webp'
import moddingRear from '../assets/modding-600lt-rear.webp'
import moddingCockpit from '../assets/modding-600lt-cockpit.webp'

type ModdingScreenshot = { src: string; alt: string; altZh: string }

export const moddingProject: {
  title: string
  metrics: readonly { value: string; label: string; labelZh: string }[]
  url?: string
  profileUrl: string
  screenshots: readonly ModdingScreenshot[]
} = {
  title: 'GTA V Modding',
  profileUrl: 'https://mod.3dmgame.com/u/22689093',
  metrics: [
    { value: '210K+', label: 'Views', labelZh: '浏览' },
    { value: '80K+', label: 'Downloads', labelZh: '下载' },
    { value: '60K+', label: 'Favorites', labelZh: '收藏' },
  ],
  screenshots: [
    { src: moddingSide, alt: 'Side profile of the silver McLaren 600LT vehicle mod in GTA V', altZh: 'GTA V 中银色迈凯伦 600LT 模组的车身侧面' },
    { src: moddingRear, alt: 'Rear wing and illuminated taillights on the McLaren 600LT vehicle mod', altZh: '迈凯伦 600LT 模组的尾翼与点亮的尾灯' },
    { src: moddingCockpit, alt: 'Driver’s view of the steering wheel, instruments and interior of the McLaren 600LT vehicle mod', altZh: '驾驶员视角下的迈凯伦 600LT 模组方向盘、仪表和内饰' },
  ],
}

export type NoteSection = {
  heading: string
  text: string
  items?: readonly (readonly [label: string, description: string])[]
}

type LibraryNote = {
  id: string
  group: 'Projects' | 'Studio'
  title: string
  filename: string
  sections: readonly NoteSection[]
}

export const projectNotes = {
  pitwall: {
    summary: "I built a race strategy simulator where tyres, energy, traffic and pit calls change the outcome.",
    body: "I built PITWALL to make the calls a race engineer makes. I run races on a fixed-step simulation and compare strategies from the same checkpoint, so I can see what changes when I pit sooner, push harder or save energy.",
    details: [
      ["Fixed-step race engine","A 100 ms simulation in a Web Worker drives timing and car position. A short-horizon planner checks braking room and surrounding traffic before committing to a path."],
      ["Strategy variables","Tyre compound, heat and wear affect grip. Stored energy and traction limit deployment. Pit-lane travel, service and rejoin all affect the cost of a stop."],
    ],
  },
  atlas: {
    summary: "I built Atlas Research to turn web research into a map I can expand, edit and trace back to sources.",
    body: "I built Atlas Research to follow up on a question without losing track of the evidence. Web search supplies the sources, DeepSeek proposes a graph, and the app validates the references and lets me expand the next question from the map.",
    details: [
      ["Search, then structure","The server searches with Tavily and gives DeepSeek excerpts with known source IDs. Validated nodes and edges are shown in React Flow."],
      ["Extend a map in place","Expansion merges related concepts and keeps citations attached. Connection discovery suggests links between existing nodes for me to review."],
    ],
  },
} as const

export const library = [
  {
    id: 'pitwall',
    group: 'Projects',
    title: 'PITWALL strategy notes',
    filename: 'pitwall-notes.txt',
    sections: [
      {
        heading: "What I built",
        text: "I built PITWALL as a race strategy simulator. From the pit wall, I control tyre choice, pace, pit calls and hybrid deployment. In Race Control, those decisions feed a continuously running race model. The timing tower and car positions come from the simulation state, so a call can play out differently in clean air, in traffic or under a neutralisation.",
      },
      {
        heading: "How the engine advances the race",
        text: "I run Race Control in a Web Worker on a fixed 100 ms simulation step. Each car has a distance along the track (Frenet s), a lateral offset from the reference line (d), and a speed. I sample track curvature and available width, then propagate the car’s motion. A backward braking pass computes how fast the car can approach upcoming corners and still slow down in time.",
      },
      {
        heading: "Variables I track",
        text: "Pace and pit instructions affect several pieces of state at once. I expose the relevant ones in Race Control so I can work out why an outcome changed.",
        items: [
          ["Vehicle and traffic","Position, lateral offset, speed, track curvature and width, available grip, gaps to other cars, and closing speed."],
          ["Tyres","Compound, temperature, wear and available grip. The model adds heat from longitudinal and lateral load, cools the tyre as the car moves, and carries the resulting grip into later ticks."],
          ["Hybrid energy","Stored, deployed and recovered energy in joules, along with electrical power in watts. Speed, traction and available charge limit deployment. Braking and, in some profiles, coasting can replenish the store."],
          ["Pit stops and race control","Pit entry, movement through the speed-limited lane, service, pit exit and rejoin. Traffic at the exit and neutralisation change how much time a pit call costs relative to staying out."],
        ],
      },
      {
        heading: "How cars decide when to attack",
        text: "I use a short-horizon trajectory planner. It evaluates options such as following, closing in or moving off line to attack. It checks whether the car can brake within the road limits and whether its swept footprint conflicts with nearby cars’ projected paths. A theoretical speed advantage is useful only if the car can get alongside and complete the move within those constraints.",
      },
      {
        heading: "How I compare strategies",
        text: "I save a race checkpoint, replay it or branch from it, and change one decision while keeping the original race setup and seed. I compare sector and lap times, gaps, tyre state, energy and finishing order. To catch planner regressions, I also check simulated car-body overlap and track-boundary violations tick by tick.",
      },
      {
        heading: "A result from the RC.6B candidate",
        text: "In a 53-lap Monza test with 22 cars under green-flag conditions, soft-to-hard on lap 18 finished P6. Soft-to-medium on lap 16, then softs on lap 36, finished P9 and took 3.46 seconds longer. That is one controlled simulator result from RC.6B. The small time difference and three-position swing are exactly the kind of trade-off I wanted to see.",
      },
      {
        heading: "What I use the results for",
        text: "I use PITWALL to compare calls inside a known setup. The physics model and tyre calibration are approximations, so I read the times as simulation results. The KennyOS preview illustrates three decisions. For a full comparison, I open Race Control, save a checkpoint and branch on the pit lap or pace setting.",
      },
    ],
  },
  {
    id: 'atlas',
    group: 'Projects',
    title: 'Atlas Research field guide',
    filename: 'atlas-field-guide.txt',
    sections: [
      {
        heading: "What I built",
        text: "I built Atlas Research for questions that split into more questions. If I ask how a solar race car could use less energy, I might need separate branches for drag, speed and electrical power. I wanted to keep those threads connected to the original question and to the material I used to explore them.",
      },
      {
        heading: "From a question to a graph",
        text: "A Next.js route sends the question to Tavily for web search. The server keeps the source URLs and excerpts, assigns source IDs, then passes the excerpts and IDs to DeepSeek. The model returns JSON describing a central question, concept or evidence nodes, and labeled relationships. The server attaches the retrieved sources to the result, and React Flow renders the validated graph.",
      },
      {
        heading: "How I check the model output",
        text: "I use Zod to validate the graph on the server and in the browser. The checks cover a single question node, unique IDs, valid edge endpoints, graph connectivity and citations that refer to source IDs the server supplied.",
        items: [
          ["Retrieved","The model links the statement to a retrieved excerpt. I can open the original page and check whether the cited passage supports the statement in context."],
          ["Synthesis","A reasoned connection between ideas or sources. I read it as an interpretation."],
          ["Unverified","The retrieved material does not establish the claim. I treat it as a lead for another search."],
        ],
      },
      {
        heading: "What happens when I expand a node",
        text: "An expansion starts from the selected node and the current graph. A new search supplies excerpts for that question, and the model proposes additional nodes and edges. I merge the proposed changes into the current graph. I normalise titles and compare overlap with Jaccard similarity, using character pairs for labels without word breaks. When a title matches an existing concept, I reuse its ID, retarget the edge, and remove duplicates or self-links. Sources with the same URL share one entry.",
      },
      {
        heading: "How connection discovery works",
        text: "Discovery answers a different question: which existing nodes could be related? It proposes pairs with no existing edge, searches for material on those pairs, then asks the model to evaluate the connections with that evidence. The suggestions stay separate from the working graph until I accept one.",
      },
      {
        heading: "How I keep the workspace usable",
        text: "I place the first nodes around the central question. New branches are placed near the selected node, with overlap checks so they do not cover existing cards. I can drag or edit the graph, keep the current map in versioned browser storage, and export a PNG or JSON locally. The research requests have time and usage limits, and the curated maps are available without a model request.",
      },
      {
        heading: "Where I check the evidence myself",
        text: "A valid source reference tells me which page to inspect. For the solar-car question, I still check the test speed, vehicle setup and what the authors measured. Search sees a limited set of excerpts, and evidence labels cannot substitute for reading the source. The Atlas window in KennyOS is a local demonstration of that workflow.",
      },
    ],
  },
  {
    id: 'studio',
    group: 'Studio',
    title: 'Inside KennyOS',
    filename: 'kennyos-studio.txt',
    sections: [
      {
        heading: 'Why I built a room',
        text: 'I wanted a place where the things I work on could sit next to each other. The race car belongs near PITWALL, and the Atlas object is a way into the research project. The monitor gives me a place for the files and tools I would actually open at a desk.',
      },
      {
        heading: 'The part I kept checking',
        text: 'When you move up to the monitor, the desktop has to line up with the screen in the room. I also wanted to be able to step away and come back to an open file. On a small screen, or if WebGL is unavailable, I open the same desktop directly so visitors can still get to the work.',
      },
    ],
  },
  {
    id: 'prism',
    group: 'Studio',
    title: 'C-PRISM materials study',
    filename: 'c-prism-notes.txt',
    sections: [
      {
        heading: 'What I was trying to see',
        text: 'I kept the C-PRISM shape the same and changed the finish. I wanted to see which edges I could still pick out in glass, and which ones read more clearly in titanium. The combined finish lets me see how the two behave next to each other under the same light.',
      },
      {
        heading: 'How to look at it',
        text: 'Rotate the sculpture a little, then change the finish without moving it again. I added the exploded view so I could see which faces were hidden when it was assembled. This is a digital materials study, so the comparison is about how it looks in the room.',
      },
    ],
  },
] as const satisfies readonly LibraryNote[]
