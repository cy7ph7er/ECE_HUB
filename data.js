/**
 * KTU S4 ECE Hub (2024 Scheme) — Complete Course & Resource Dataset
 * Pure static dataset with zero external dependencies.
 */

window.KTU_DATA = {
  meta: {
    title: "KTU S4 ECE Hub (2024 Scheme)",
    semester: "S4",
    branch: "ECE",
    scheme: "2024 Scheme",
    totalCredits: 24,
    defaultExamDate: "2027-05-15T09:30"
  },

  portals: [
    {
      id: "ktuspecial",
      label: "KTU Special S4 ECE",
      shortLabel: "KTU Special",
      url: "https://ktuspecial.in/2024-scheme/ece/s4/",
      icon: "book",
      description: "Official S4 ECE 2024 scheme notes, syllabus & PYQs"
    },
    {
      id: "ktuarchive",
      label: "KTU-Archive (Ad-Free PYQs & ZIP)",
      shortLabel: "KTU-Archive",
      url: "https://ktu-archive.vercel.app/",
      icon: "archive",
      description: "Ad-free previous year question papers and ZIP downloads"
    },
    {
      id: "ktunoteslive",
      label: "KTUNotes.live (2024 Free Notes)",
      shortLabel: "KTUNotes.live",
      url: "https://ktunotes.live/",
      icon: "file",
      description: "Free KTU 2024 scheme module notes"
    },
    {
      id: "keralatimetable",
      label: "Kerala Timetable PDFs (GitHub Pages)",
      shortLabel: "Kerala Timetable",
      url: "https://keralatimetable.github.io/notes.html",
      icon: "compass",
      description: "Free KTU notes PDFs hosted on GitHub Pages"
    }
  ],

  timetable: {
    sectionTitle: "Semester IV B",
    days: ["MON", "TUE", "WED", "THU", "FRI"],
    dayNames: {
      MON: "Monday",
      TUE: "Tuesday",
      WED: "Wednesday",
      THU: "Thursday",
      FRI: "Friday"
    },
    defaultTimings: {
      P1: { start: "09:00", end: "09:55", label: "Period 1" },
      P2: { start: "09:55", end: "10:50", label: "Period 2" },
      P3: { start: "11:05", end: "12:00", label: "Period 3" },
      LUNCH: { start: "12:00", end: "13:00", label: "Lunch Break" },
      P4: { start: "13:00", end: "13:55", label: "Period 4" },
      P5: { start: "13:55", end: "14:50", label: "Period 5" },
      P6: { start: "15:00", end: "15:55", label: "Period 6" }
    },
    schedule: {
      MON: [
        { id: "MON-P1", startPeriod: 1, span: 1, code: "PCECT402", display: "PCECT402", title: "Signals and Systems", kind: "subject" },
        { id: "MON-P2", startPeriod: 2, span: 1, code: "PCECT403", display: "PCECT403", title: "Linear Integrated Circuits", kind: "subject" },
        { id: "MON-P3", startPeriod: 3, span: 1, code: "PBECT404", display: "PBECT404", title: "Microcontrollers", kind: "subject" },
        { id: "MON-P4", startPeriod: 4, span: 1, code: "GBMAT401", display: "MATHS", title: "Mathematics for Electrical Science 4", kind: "subject" },
        { id: "MON-P5", startPeriod: 5, span: 1, code: "PBECT404", display: "PBECT404", title: "Microcontrollers", kind: "subject" },
        { id: "MON-P6", startPeriod: 6, span: 1, code: "UCHUT347", display: "UCHUT347", title: "Engineering Ethics & Sustainable Development", kind: "subject" }
      ],
      TUE: [
        { id: "TUE-P1", startPeriod: 1, span: 1, code: "PBECT404", display: "PBECT404", title: "Microcontrollers", kind: "subject" },
        { id: "TUE-P2", startPeriod: 2, span: 1, code: "PCECT402", display: "PCECT402", title: "Signals and Systems", kind: "subject" },
        { id: "TUE-P3", startPeriod: 3, span: 1, code: "PCECT403", display: "PCECT403", title: "Linear Integrated Circuits", kind: "subject" },
        { id: "TUE-P4", startPeriod: 4, span: 1, code: "PEECT411", display: "PEECT411", title: "Instrumentation", kind: "subject" },
        { id: "TUE-P5", startPeriod: 5, span: 1, code: "GBMAT401", display: "MATHS", title: "Mathematics for Electrical Science 4", kind: "subject" },
        { id: "TUE-P6", startPeriod: 6, span: 1, code: "PCECT402", display: "PCECT402", title: "Signals and Systems", kind: "subject" }
      ],
      WED: [
        { id: "WED-P1", startPeriod: 1, span: 1, code: "GBMAT401", display: "MATHS", title: "Mathematics for Electrical Science 4", kind: "subject" },
        { id: "WED-P2", startPeriod: 2, span: 1, code: "PBECT404", display: "PBECT404", title: "Microcontrollers", kind: "subject" },
        { id: "WED-P3", startPeriod: 3, span: 1, code: "PCECT402", display: "PCECT402", title: "Signals and Systems", kind: "subject" },
        { id: "WED-P4-6", startPeriod: 4, span: 3, code: "PCECL407/PCECL408", display: "PCECL407/PCECL408", title: "LIC Lab / Microcontroller Lab", kind: "lab", batch1: "PCECL407", batch2: "PCECL408" }
      ],
      THU: [
        { id: "THU-P1-3", startPeriod: 1, span: 3, code: "PCECL407/PCECL408", display: "PCECL407/PCECL408", title: "LIC Lab / Microcontroller Lab", kind: "lab", batch1: "PCECL408", batch2: "PCECL407" },
        { id: "THU-P4", startPeriod: 4, span: 1, code: "UCHUT347", display: "UCHUT347", title: "Engineering Ethics & Sustainable Development", kind: "subject" },
        { id: "THU-P5", startPeriod: 5, span: 1, code: "A", display: "A", title: "Advisory / Activity Hour", kind: "activity" },
        { id: "THU-P6", startPeriod: 6, span: 1, code: "M/H", display: "M/H", title: "Minor / Honours — Linear Algebra for Communication", kind: "mh" }
      ],
      FRI: [
        { id: "FRI-P1", startPeriod: 1, span: 1, code: "PCECT403", display: "PCECT403", title: "Linear Integrated Circuits", kind: "subject" },
        { id: "FRI-P2", startPeriod: 2, span: 1, code: "PEECT411", display: "PEECT411", title: "Instrumentation", kind: "subject" },
        { id: "FRI-P3", startPeriod: 3, span: 1, code: "PCECT403", display: "PCECT403", title: "Linear Integrated Circuits", kind: "subject" },
        { id: "FRI-P4", startPeriod: 4, span: 1, code: "PEECT411", display: "PEECT411", title: "Instrumentation", kind: "subject" },
        { id: "FRI-P5-6", startPeriod: 5, span: 2, code: "M/H", display: "M/H", title: "Minor / Honours — Linear Algebra for Communication", kind: "mh" }
      ]
    }
  },

  subjects: [
    {
      code: "GBMAT401",
      title: "Mathematics for Electrical Science 4",
      shortTitle: "Maths 4",
      credits: 3,
      cie: 40,
      ese: 60,
      markSplit: "CIE 40 / ESE 60",
      category: "Core",
      filterGroup: "Theory",
      type: "theory",
      accent: "cyan",
      textbook: "T. Veerarajan & J. L. Devore",
      syllabusUrl: "https://ktuspecial.in/2024-scheme/ece/s4/",
      notesUrl: "https://ktuspecial.in/2024-scheme/ece/s4/",
      pyqUrl: "https://ktunotes.in/ktu-gbmat401-question-papers-2024-scheme/",
      archivePyqUrl: "https://ktu-archive.vercel.app/semester/4/GBMAT401",
      resources: [
        {
          label: "KTU Special S4 ECE Notes",
          url: "https://ktuspecial.in/2024-scheme/ece/s4/",
          type: "Notes"
        },
        {
          label: "KTU-Archive GBMAT401 PYQs (Ad-Free)",
          url: "https://ktu-archive.vercel.app/semester/4/GBMAT401",
          type: "PYQs"
        },
        {
          label: "KTU Notes GBMAT401 PYQs",
          url: "https://ktunotes.in/ktu-gbmat401-question-papers-2024-scheme/",
          type: "PYQs"
        }
      ],
      modules: [
        {
          number: 1,
          title: "Discrete Probability Distributions",
          topics: [
            "Discrete random variables",
            "PMF & CDF",
            "Expectation & variance",
            "Binomial distribution",
            "Poisson distribution",
            "Joint & marginal PMF"
          ],
          videos: [
            {
              channel: "CUSA Academy",
              title: "GBMAT401 Module 1 (2024 Scheme)",
              url: "https://www.youtube.com/playlist?list=PLw1ast0A1paj-Kvx-4NypJWhF-icoZ9aD",
              kind: "playlist"
            },
            {
              channel: "RVS Maths Academy",
              title: "GBMAT401 Module 1 Lecture",
              url: "https://www.youtube.com/watch?v=KWHCAf3uY0Q",
              kind: "video"
            },
            {
              channel: "BTech Mathematics",
              title: "Discrete Probability",
              url: "https://www.youtube.com/playlist?list=PLZKuc5xrMu7eDboNVTETqIWjMgfGCl4Mq",
              kind: "playlist"
            },
            {
              channel: "Regi Devi",
              title: "Discrete Distributions",
              url: "https://www.youtube.com/playlist?list=PLLoqRdKu_Ihx2DjpZMmmilV3m2-7vG39o",
              kind: "playlist"
            }
          ],
          tip: "Practice Poisson approximation to Binomial and joint PMF marginal/independence problems."
        },
        {
          number: 2,
          title: "Continuous Probability Distributions",
          topics: [
            "Continuous random variables",
            "PDF & CDF",
            "Uniform distribution",
            "Exponential distribution",
            "Normal distribution & standard normal tables",
            "Joint & marginal PDF",
            "Statistical independence"
          ],
          videos: [
            {
              channel: "Regi Devi",
              title: "GBMAT401 Module 2 (2024 Scheme)",
              url: "https://www.youtube.com/playlist?list=PLLoqRdKu_IhwViqxOm8_-pEx0L2nOSEqj",
              kind: "playlist"
            },
            {
              channel: "BTech Mathematics",
              title: "Continuous Probability",
              url: "https://www.youtube.com/playlist?list=PLZKuc5xrMu7cbaCkJhxDTbLo7M8xBNBOv",
              kind: "playlist"
            }
          ],
          tip: "Master Z-table area lookups for Normal distribution and memoryless property of Exponential distribution."
        },
        {
          number: 3,
          title: "Statistical Inference & Hypothesis Testing",
          topics: [
            "Point & interval estimation",
            "Confidence intervals (Normal & t-distribution)",
            "Null & alternative hypotheses",
            "Type I & Type II errors",
            "Large-sample Z-tests",
            "Small-sample t-tests"
          ],
          videos: [
            {
              channel: "RVS Maths Academy / BTech Mathematics",
              title: "Hypothesis Testing & Confidence Intervals (MAT202 Mod 4 — identical templates & table lookups)",
              url: "https://www.youtube.com/results?search_query=BTech+Mathematics+KTU+Hypothesis+Testing+Confidence+Interval",
              kind: "search"
            }
          ],
          tip: "Memorize critical Z-values (1.96, 2.58) and clearly write Null Hypothesis (H₀), Test Statistic, and Conclusion in steps."
        },
        {
          number: 4,
          title: "Random Processes",
          topics: [
            "Classification of random processes",
            "Strict-Sense Stationary (SSS)",
            "Wide-Sense Stationary (WSS)",
            "Autocorrelation function & properties",
            "Mean/Correlation/Distribution Ergodicity"
          ],
          videos: [
            {
              channel: "Regi Devi",
              title: "Random Processes (MAT204 Mod 3, exact match)",
              url: "https://www.youtube.com/playlist?list=PLLoqRdKu_IhzDihW-WwkEKX01mpK-fkKP",
              kind: "playlist"
            }
          ],
          tip: "Proving whether a given sinusoidal process X(t) = A cos(ωt + θ) is WSS is the highest-frequency Part B question."
        }
      ]
    },

    {
      code: "PCECT402",
      title: "Signals and Systems",
      shortTitle: "Signals & Systems",
      credits: 4,
      cie: 40,
      ese: 60,
      markSplit: "CIE 40 / ESE 60",
      category: "Core",
      filterGroup: "Theory",
      type: "theory",
      accent: "violet",
      textbook: "Oppenheim & Willsky / A. Anand Kumar",
      syllabusUrl: "https://ktuspecial.in/ktu-syllabus/pcect402/",
      notesUrl: "https://ktuspecial.in/2024-scheme/ece/s4/",
      pyqUrl: "https://ktunotes.in/category/s4-ece-2024-scheme/",
      resources: [
        {
          label: "KTU Special PCECT402 Syllabus",
          url: "https://ktuspecial.in/ktu-syllabus/pcect402/",
          type: "Syllabus"
        },
        {
          label: "KTU Special S4 ECE Notes",
          url: "https://ktuspecial.in/2024-scheme/ece/s4/",
          type: "Notes"
        }
      ],
      modules: [
        {
          number: 1,
          title: "Signals, Systems & Convolution",
          topics: [
            "CT & DT elementary signals",
            "Time scaling/shifting/reversal operations",
            "System properties (Linear, Time-Invariant, Causal, Stable, Invertible, Memory)",
            "CT Convolution integral",
            "DT Convolution sum"
          ],
          videos: [
            {
              channel: "B Tech Made easy",
              title: "PCECT402 Module 1 (2024 Scheme)",
              url: "https://www.youtube.com/playlist?list=PLU9qGTRXUDkldHXUg7orbs1Rh1eIO0Eo8",
              kind: "playlist"
            },
            {
              channel: "KTU Online Study App",
              title: "PCECT402 Full 2024 Scheme",
              url: "https://www.youtube.com/playlist?list=PLC6lIQcplGOTUV7smbXiTSnqXU6PZK0bp",
              kind: "playlist"
            }
          ],
          tip: "Always sketch flipped-and-shifted limits carefully for graphical convolution."
        },
        {
          number: 2,
          title: "Continuous-Time Fourier & Laplace Transforms",
          topics: [
            "Exponential Fourier series",
            "Continuous-Time Fourier Transform (CTFT)",
            "Convergence & Gibbs phenomenon",
            "CTFT properties",
            "Bilateral Laplace transform",
            "Region of Convergence (ROC) properties",
            "Relation between Laplace & Fourier transforms"
          ],
          videos: [
            {
              channel: "B Tech Made easy",
              title: "Signals & Systems Full Module Playlist",
              url: "https://www.youtube.com/playlist?list=PLU9qGTRXUDkmeejZxq63ZkbkteGINZq_o",
              kind: "playlist"
            },
            {
              channel: "KTU Online Study App",
              title: "PCECT402 2024 Scheme",
              url: "https://www.youtube.com/playlist?list=PLC6lIQcplGOTUV7smbXiTSnqXU6PZK0bp",
              kind: "playlist"
            }
          ],
          tip: "ROC sketching and property-based transform derivations carry guaranteed marks."
        },
        {
          number: 3,
          title: "Sampling, DTFT & Z-Transform",
          topics: [
            "Sampling theorem",
            "Nyquist rate & aliasing",
            "Discrete-Time Fourier Series (DTFS)",
            "DTFT & properties",
            "Z-transform & ROC",
            "Inverse Z-transform (partial fractions/contour)",
            "Relation between DTFT & Z-transform"
          ],
          videos: [
            {
              channel: "B Tech Made easy",
              title: "Module 4 / Z-Transform & Sampling Overlap",
              url: "https://www.youtube.com/playlist?list=PLU9qGTRXUDkk0Xvg5pXevSpBMXwqSjdDw",
              kind: "playlist"
            },
            {
              channel: "B Tech Made easy",
              title: "Full Signals & Systems",
              url: "https://www.youtube.com/playlist?list=PLU9qGTRXUDkmeejZxq63ZkbkteGINZq_o",
              kind: "playlist"
            }
          ],
          tip: "Double-check causal (exterior of circle) vs. anti-causal (interior of circle) ROC rules for inverse Z-transform."
        },
        {
          number: 4,
          title: "LTI System Analysis Using Transforms",
          topics: [
            "Transfer function H(s) & H(z)",
            "Magnitude & phase response",
            "CT LTI analysis via Laplace/Fourier",
            "DT LTI analysis via DTFT/Z-transform",
            "Stability & causality from pole-zero plots & ROC"
          ],
          videos: [
            {
              channel: "KTU Online Study App",
              title: "PCECT402 2024 Scheme",
              url: "https://www.youtube.com/playlist?list=PLC6lIQcplGOTUV7smbXiTSnqXU6PZK0bp",
              kind: "playlist"
            },
            {
              channel: "B Tech Made easy",
              title: "Full Signals & Systems",
              url: "https://www.youtube.com/playlist?list=PLU9qGTRXUDkmeejZxq63ZkbkteGINZq_o",
              kind: "playlist"
            }
          ],
          tip: "Practice solving linear constant-coefficient differential and difference equations using unilateral/bilateral transforms."
        }
      ]
    },

    {
      code: "PCECT403",
      title: "Linear Integrated Circuits",
      shortTitle: "Linear IC",
      credits: 4,
      cie: 40,
      ese: 60,
      markSplit: "CIE 40 / ESE 60",
      category: "Core",
      filterGroup: "Theory",
      type: "theory",
      accent: "cyan",
      textbook: "D. Roy Choudhury & Shail B. Jain",
      syllabusUrl: "https://ktuspecial.in/2024-scheme/ece/s4/",
      notesUrl: "https://ktuspecial.in/pcect403-linear-integrated-circuit-notes-2024-scheme/",
      pyqUrl: "https://ktuspecial.in/pyq/pcect403/",
      archivePyqUrl: "https://ktu-archive.vercel.app/semester/4/PCECT403",
      resources: [
        {
          label: "KTU Special PCECT403 Notes (All 4 Modules)",
          url: "https://ktuspecial.in/pcect403-linear-integrated-circuit-notes-2024-scheme/",
          type: "Notes"
        },
        {
          label: "KTU-Archive PCECT403 PYQs (Ad-Free)",
          url: "https://ktu-archive.vercel.app/semester/4/PCECT403",
          type: "PYQs"
        },
        {
          label: "KTU Special PCECT403 PYQs",
          url: "https://ktuspecial.in/pyq/pcect403/",
          type: "PYQs"
        }
      ],
      modules: [
        {
          number: 1,
          title: "Differential Amplifiers & Op-Amp Fundamentals",
          topics: [
            "BJT differential amplifier (DC & AC analysis)",
            "CMRR",
            "Constant current bias",
            "Two-transistor / Widlar / Wilson current mirrors",
            "IC 741 internal block diagram",
            "Ideal vs. practical Op-Amp parameters (slew rate, offset)"
          ],
          videos: [
            {
              channel: "LEARN ECE",
              title: "LIC 2024 Scheme Module 1",
              url: "https://www.youtube.com/playlist?list=PLwP-RlbOGPXvlOwplLaoEj6EJ4OG1tqEs",
              kind: "playlist"
            },
            {
              channel: "KTU ECE CLASSROOM",
              title: "Complete LIC KTU",
              url: "https://www.youtube.com/playlist?list=PL2UV2EJdMQmhPSXF3YBFTYP2Pw2YiEmUl",
              kind: "playlist"
            }
          ],
          tip: "Current mirror derivations (Widlar/Wilson) and IC 741 block diagrams repeat in almost every paper."
        },
        {
          number: 2,
          title: "Op-Amp Linear & Non-Linear Applications",
          topics: [
            "Negative feedback topologies",
            "Virtual ground",
            "Inverting & non-inverting amplifiers",
            "Instrumentation amplifier",
            "V-I & I-V converters",
            "Practical integrator & differentiator",
            "Precision half/full-wave rectifiers",
            "Schmitt trigger",
            "Log & Antilog amplifiers"
          ],
          videos: [
            {
              channel: "KTU ECE CLASSROOM",
              title: "Complete LIC KTU",
              url: "https://www.youtube.com/playlist?list=PL2UV2EJdMQmhPSXF3YBFTYP2Pw2YiEmUl",
              kind: "playlist"
            },
            {
              channel: "Engineering Funda",
              title: "Operational Amplifier Playlist",
              url: "https://www.youtube.com/playlist?list=PLgwJf8NK-2e4eRCovx39c9LcKakG18y_X",
              kind: "playlist"
            }
          ],
          tip: "Draw clean input/output waveforms for Schmitt trigger and precision rectifiers to score full marks."
        },
        {
          number: 3,
          title: "Oscillators, Active Filters & Voltage Regulators",
          topics: [
            "RC Phase-shift & Wien-bridge oscillators",
            "Square/triangular waveform generators",
            "Astable & monostable multivibrators",
            "1st & 2nd-order Butterworth active filters (LPF, HPF, BPF)",
            "State variable filters",
            "IC 723 voltage regulator (low/high voltage, current limiting, fold-back limiting, current boosting)"
          ],
          videos: [
            {
              channel: "LEARN ECE",
              title: "LIC 2024 Scheme Module 3",
              url: "https://www.youtube.com/playlist?list=PLwP-RlbOGPXvmxz5ZA7ZnjsQYFfPBHGZR",
              kind: "playlist"
            },
            {
              channel: "Shastra Technical Institute",
              title: "LIC KTU",
              url: "https://www.youtube.com/playlist?list=PLpOlX5FjW5ZBGCGTEPNIA8H-GEBJyDCHl",
              kind: "playlist"
            }
          ],
          tip: "IC 723 was Module 5 in the 2019 scheme (ECT301)—grab those lectures at the end of older playlists."
        },
        {
          number: 4,
          title: "Specialized ICs — 555 Timer, VCO & PLL",
          topics: [
            "IC 555 functional block diagram",
            "555 Astable & Monostable multivibrator design",
            "VCO IC LM566",
            "Phase Locked Loop (PLL) working & closed-loop analysis",
            "Lock range & capture range",
            "PLL IC 565",
            "Frequency multiplication & FM demodulation"
          ],
          videos: [
            {
              channel: "Shastra Technical Institute",
              title: "LIC KTU",
              url: "https://www.youtube.com/playlist?list=PLpOlX5FjW5ZBGCGTEPNIA8H-GEBJyDCHl",
              kind: "playlist"
            },
            {
              channel: "KTU ECE CLASSROOM",
              title: "Complete LIC KTU",
              url: "https://www.youtube.com/playlist?list=PL2UV2EJdMQmhPSXF3YBFTYP2Pw2YiEmUl",
              kind: "playlist"
            }
          ],
          tip: "Memorize exact 555 astable duty-cycle/frequency formulas and PLL lock/capture range formulas."
        }
      ]
    },

    {
      code: "PBECT404",
      title: "Microcontrollers",
      shortTitle: "Microcontrollers",
      credits: 4,
      cie: 60,
      ese: 40,
      markSplit: "CIE 60 (30 Project) / ESE 40",
      category: "PBL",
      filterGroup: "PBL",
      type: "theory",
      accent: "violet",
      note: "Project-Based Learning — 30 Marks CIE Project",
      textbook: "Muhammad Ali Mazidi (8051)",
      syllabusUrl: "https://ktuspecial.in/pbect404-microcontrollers-notes-ktu-ece-s4-2024-scheme/",
      notesUrl: "https://ktuspecial.in/pbect404-microcontrollers-notes-ktu-ece-s4-2024-scheme/",
      pyqUrl: "https://ktunotes.in/ktu-pbect404-question-papers-2024-scheme/",
      archivePyqUrl: "https://ktu-archive.vercel.app/semester/4/PBECT404",
      resources: [
        {
          label: "KTU Special PBECT404 Notes & 5 Solved Model Papers",
          url: "https://ktuspecial.in/pbect404-microcontrollers-notes-ktu-ece-s4-2024-scheme/",
          type: "Notes"
        },
        {
          label: "KTU-Archive PBECT404 PYQs (Ad-Free)",
          url: "https://ktu-archive.vercel.app/semester/4/PBECT404",
          type: "PYQs"
        },
        {
          label: "KTU Notes PBECT404 Question Papers",
          url: "https://ktunotes.in/ktu-pbect404-question-papers-2024-scheme/",
          type: "PYQs"
        }
      ],
      modules: [
        {
          number: 1,
          title: "8051 Architecture & Memory Organization",
          topics: [
            "General microcontroller architecture",
            "8051 block diagram & pinout",
            "PSW register flags",
            "Internal RAM (00H–7FH) & register banks",
            "Bit-addressable area (20H–2FH)",
            "Stack & SFRs",
            "I/O ports (P0–P3)",
            "Interrupt structure"
          ],
          videos: [
            {
              channel: "Shastra Technical Institute",
              title: "8051 Microcontroller (ECT206 KTU)",
              url: "https://www.youtube.com/playlist?list=PLpOlX5FjW5ZDcarbzmybijF6yTm7rKY5d",
              kind: "playlist"
            },
            {
              channel: "IMPLearn",
              title: "Microcontroller 8051 Complete",
              url: "https://www.youtube.com/playlist?list=PL5GLDcBhbkC_JR3mGTUoU7O8n-pWyslDd",
              kind: "playlist"
            }
          ],
          tip: "Internal RAM layout (00H–7FH) and PSW bit breakdown are virtually guaranteed questions."
        },
        {
          number: 2,
          title: "Instruction Set & Addressing Modes",
          topics: [
            "Addressing modes (Immediate, Register, Direct, Indirect, Indexed)",
            "Data transfer instructions (MOV, MOVX, MOVC, PUSH/POP)",
            "Arithmetic & logical instructions",
            "Bit manipulation",
            "Branching & call instructions",
            "External memory interfacing"
          ],
          videos: [
            {
              channel: "IMPLearn",
              title: "Microcontroller 8051 Complete",
              url: "https://www.youtube.com/playlist?list=PL5GLDcBhbkC_JR3mGTUoU7O8n-pWyslDd",
              kind: "playlist"
            },
            {
              channel: "Shastra Technical Institute",
              title: "8051 Microcontroller",
              url: "https://www.youtube.com/playlist?list=PLpOlX5FjW5ZDcarbzmybijF6yTm7rKY5d",
              kind: "playlist"
            }
          ],
          tip: "Clearly distinguish MOV (internal RAM), MOVX (external RAM), and MOVC (code ROM)."
        },
        {
          number: 3,
          title: "8051 Assembly & Embedded C Programming",
          topics: [
            "Assembly language structure & directives (ORG, DB, EQU, END)",
            "Subroutines & stack usage",
            "Software time-delay calculations (11.0592 MHz crystal)",
            "Embedded C data types & advantages",
            "Basic 8051 Embedded C port programming"
          ],
          videos: [
            {
              channel: "Shastra Technical Institute",
              title: "8051 Microcontroller",
              url: "https://www.youtube.com/playlist?list=PLpOlX5FjW5ZDcarbzmybijF6yTm7rKY5d",
              kind: "playlist"
            },
            {
              channel: "IMPLearn",
              title: "Microcontroller 8051 Complete",
              url: "https://www.youtube.com/playlist?list=PL5GLDcBhbkC_JR3mGTUoU7O8n-pWyslDd",
              kind: "playlist"
            }
          ],
          tip: "Remember 1 machine cycle = 12 oscillator periods = 1.085 µs at 11.0592 MHz for delay loop problems."
        },
        {
          number: 4,
          title: "Timers, Serial Communication & Interrupts",
          topics: [
            "Timer/Counter 0 & 1 (TMOD, TCON registers, Modes 0–3)",
            "Square wave generation using timers",
            "Serial communication (SCON register, RS-232, Baud rate calculation via Timer 1 Mode 2)",
            "Interrupt programming (IE & IP registers, vector addresses)"
          ],
          videos: [
            {
              channel: "Shastra Technical Institute",
              title: "8051 Microcontroller",
              url: "https://www.youtube.com/playlist?list=PLpOlX5FjW5ZDcarbzmybijF6yTm7rKY5d",
              kind: "playlist"
            },
            {
              channel: "IMPLearn",
              title: "Microcontroller 8051 Complete",
              url: "https://www.youtube.com/playlist?list=PL5GLDcBhbkC_JR3mGTUoU7O8n-pWyslDd",
              kind: "playlist"
            }
          ],
          tip: "Draw exact 8-bit register diagrams for TMOD, TCON, SCON, IE, and IP in Part B answers. Also prioritize your 30-mark PBL hardware project milestones!"
        }
      ]
    },

    {
      code: "PEECT411",
      title: "Instrumentation",
      shortTitle: "Instrumentation",
      credits: 3,
      cie: 40,
      ese: 60,
      markSplit: "CIE 40 / ESE 60",
      category: "Elective",
      filterGroup: "Elective",
      type: "theory",
      accent: "cyan",
      note: "Program Elective I",
      textbook: "A. K. Sawhney / H. S. Kalsi / W. Bolton (PLC)",
      syllabusUrl: "https://ktuspecial.in/ktu-syllabus/peect411/",
      notesUrl: "https://ktuspecial.in/peect411-instrumentation-notes-ktu-ece-s4-elective/",
      pyqUrl: "https://ktuspecial.in/pyq/peect411",
      resources: [
        {
          label: "KTU Special PEECT411 Notes (2 Sets, All 4 Modules)",
          url: "https://ktuspecial.in/peect411-instrumentation-notes-ktu-ece-s4-elective/",
          type: "Notes"
        },
        {
          label: "KTU Special PEECT411 Official Syllabus",
          url: "https://ktuspecial.in/ktu-syllabus/peect411/",
          type: "Syllabus"
        },
        {
          label: "KTU Special PEECT411 Question Papers",
          url: "https://ktuspecial.in/pyq/peect411",
          type: "PYQs"
        }
      ],
      modules: [
        {
          number: 1,
          title: "Introduction to Measuring Instruments",
          topics: [
            "Generalized configurations & functional elements of instrumentation systems",
            "Need for measurement systems",
            "Classification of measuring instruments (null/deflection, analog/digital)",
            "Static characteristics (accuracy, precision, sensitivity, resolution, linearity, hysteresis, drift, dead zone)",
            "Dynamic characteristics (speed of response, fidelity, lag, dynamic error)",
            "Sensors & Transducers classification and selection criteria"
          ],
          videos: [
            {
              channel: "Ekeeda",
              title: "Principles of Measurement & Instrumentation",
              url: "https://www.youtube.com/playlist?list=PLL6Ah8JHS-GA71TnwPGuOCmrt1OdHgrWn",
              kind: "playlist"
            },
            {
              channel: "Bulb & Beaker",
              title: "Measurements & Instrumentation",
              url: "https://www.youtube.com/playlist?list=PLOLbwR_vA1YhFY-Ye5bGwskKmyZ4eEc9J",
              kind: "playlist"
            }
          ],
          tip: "Draw the full 6-block Generalized Measurement System diagram with a real example (like a Bourdon gauge or ammeter) — top Part B scorer."
        },
        {
          number: 2,
          title: "Transducers",
          topics: [
            "Resistive transducers (Potentiometers, Metallic & Semiconductor Strain Gauges, RTD / Resistance Thermometer, Thermistors)",
            "Inductive transducers (LVDT — construction, working, characteristics)",
            "Capacitive transducers (capacitive microphone, differential capacitive)",
            "Active transducers (Thermocouple, Piezoelectric, Hall Effect, Flow meter)"
          ],
          videos: [
            {
              channel: "Ekeeda",
              title: "Electronic Instrumentation & Measurement (EIM)",
              url: "https://www.youtube.com/playlist?list=PLm_MSClsnwm9HsQaejlrxvkNPWbvxgwWs",
              kind: "playlist"
            },
            {
              channel: "Electronics for You",
              title: "Transducers & Sensors",
              url: "https://www.youtube.com/playlist?list=PLe25ovnCxlLRePrD-B1xNsW6BHNWsFD5R",
              kind: "playlist"
            },
            {
              channel: "Backbench Engineering Community",
              title: "KTU Instrumentation",
              url: "https://www.youtube.com/playlist?list=PL9LmgK6GOKOOD5_0BsVc46tr2gupMi2ZB",
              kind: "playlist"
            }
          ],
          tip: "Always structure transducer answers in 5 headings: Principle, Neat Diagram, Working, Advantages/Disadvantages, Applications. LVDT & Strain Gauge are high-priority."
        },
        {
          number: 3,
          title: "Electronic Measuring Instruments",
          topics: [
            "Digital Storage Oscilloscope (DSO)",
            "Waveform analyzer",
            "Digital frequency meter",
            "Harmonic distortion meter",
            "Harmonic analyzer",
            "Spectrum analyzer",
            "Logic state analyzer",
            "IEEE-488 General Purpose Interface Bus (GPIB) architecture & applications",
            "EMI, Grounding and Shielding"
          ],
          videos: [
            {
              channel: "Ekeeda",
              title: "Electronic Instruments & Measurements",
              url: "https://www.youtube.com/playlist?list=PLm_MSClsnwm8QtyYpwmQpXjp1XnvuKcRk",
              kind: "playlist"
            },
            {
              channel: "TechIndus",
              title: "Electronic Measurements & Instrumentation (EMI)",
              url: "https://www.youtube.com/playlist?list=PLuY5phHv_ajFKO-owTh28Q93Uwye04hV_",
              kind: "playlist"
            }
          ],
          tip: "Memorize clean block diagrams for DSO, Spectrum Analyzer, Logic Analyzer, and IEEE-488 GPIB bus lines (8 Data, 3 Handshake, 5 Management)."
        },
        {
          number: 4,
          title: "PLC Programming",
          topics: [
            "PLC basics & ON/OFF inputs",
            "Creating Ladder logic diagrams",
            "Register basics",
            "PLC Timers (TON, TOF) & Counters (CTU, CTD)",
            "PLC Arithmetic & Number comparison functions",
            "Data handling functions (Skip, Master Control Relay / MCR, Jump with return & non-return, Data table / Register / Move functions)",
            "PLC functions with BITS"
          ],
          videos: [
            {
              channel: "Industrial Solutions",
              title: "Learning PLC",
              url: "https://www.youtube.com/playlist?list=PLloD9Ffp34hL3HBgIcBJJqjHHWwTqj4dX",
              kind: "playlist"
            },
            {
              channel: "Robo CAD",
              title: "PLC Programming Full Series",
              url: "https://www.youtube.com/playlist?list=PL_gRt21XQOInBoTeIMwod2LwFe0S9Ck31",
              kind: "playlist"
            }
          ],
          tip: "Practice drawing clean Ladder Logic rungs for Start/Stop motor latch, Timer-delayed lamp, and MCR/Skip blocks — easiest module to score full marks."
        }
      ]
    },

    {
      code: "UCHUT347",
      title: "Engineering Ethics & Sustainable Development",
      shortTitle: "Ethics & Sustainability",
      credits: 2,
      cie: 50,
      ese: 50,
      markSplit: "CIE 50 / ESE 50",
      category: "Humanities",
      filterGroup: "Theory",
      type: "theory",
      accent: "emerald",
      note: "Activity & Portfolio-heavy",
      textbook: "KTU Humanities Reference & Case Studies",
      syllabusUrl: "https://ktuspecial.in/ktu-uchut347-engineering-ethics-sustainable-development-notes2024-scheme/",
      notesUrl: "https://ktunotes.in/ktu-uchut347-notes-2024-scheme/",
      pyqUrl: "https://ktunotes.in/ktu-uchut347-notes-2024-scheme/",
      resources: [
        {
          label: "KTU Notes UCHUT347 (All 4 Modules + 20 Imp Qs)",
          url: "https://ktunotes.in/ktu-uchut347-notes-2024-scheme/",
          type: "Notes"
        },
        {
          label: "KTU Special UCHUT347 Notes",
          url: "https://ktuspecial.in/ktu-uchut347-engineering-ethics-sustainable-development-notes2024-scheme/",
          type: "Notes"
        }
      ],
      modules: [
        {
          number: 1,
          title: "Professional Ethics & Social Responsibility",
          topics: [
            "Engineering ethics fundamentals",
            "Moral dilemmas & whistleblowing",
            "Cybertrust & data ethics",
            "Gender studies & workplace inclusivity",
            "Codes of ethics (IEEE/NSPE)"
          ],
          videos: [
            {
              channel: "Clearitt Learning",
              title: "UCHUT347 2024 Scheme Full Course",
              url: "https://www.youtube.com/playlist?list=PL6bsOk8XhsHYHG2JBiXhVs2MT12T45N4o",
              kind: "playlist"
            }
          ],
          tip: "Use real engineering case studies (Challenger, Bhopal, Volkswagen) in answers for extra marks."
        },
        {
          number: 2,
          title: "Environmental Ethics & Sustainability Metrics",
          topics: [
            "Environmental ethics",
            "Triple Bottom Line (People, Planet, Profit)",
            "Life Cycle Assessment (LCA)",
            "Carbon footprint",
            "Kerala & India ecosystems"
          ],
          videos: [
            {
              channel: "Clearitt Learning",
              title: "UCHUT347 Full Course",
              url: "https://www.youtube.com/playlist?list=PL6bsOk8XhsHYHG2JBiXhVs2MT12T45N4o",
              kind: "playlist"
            }
          ],
          tip: "Clearly draw the 4 stages of LCA (Goal/Scope, Inventory, Impact Assessment, Interpretation)."
        },
        {
          number: 3,
          title: "Resource Management & Circular Economy",
          topics: [
            "Sustainable water management",
            "Zero-waste principles",
            "Circular economy models",
            "E-waste & green manufacturing",
            "E-mobility & sustainable transport"
          ],
          videos: [
            {
              channel: "Clearitt Learning",
              title: "UCHUT347 Full Course",
              url: "https://www.youtube.com/playlist?list=PL6bsOk8XhsHYHG2JBiXhVs2MT12T45N4o",
              kind: "playlist"
            }
          ],
          tip: "Contrast Linear Economy vs. Circular Economy with a neat flow diagram."
        },
        {
          number: 4,
          title: "Climate Action, Renewables & Policy",
          topics: [
            "Renewable energy integration",
            "Climate change mitigation & adaptation",
            "Paris Agreement & SDGs",
            "Indian environmental policies & EIA"
          ],
          videos: [
            {
              channel: "Edutech AI Prime",
              title: "UCHUT347 Full Revision",
              url: "https://www.youtube.com/playlist?list=PLWikhDVfI_-hMkvfXp91J-e0UyRk0cA1P",
              kind: "playlist"
            },
            {
              channel: "Clearitt Learning",
              title: "UCHUT347 Full Course",
              url: "https://www.youtube.com/playlist?list=PL6bsOk8XhsHYHG2JBiXhVs2MT12T45N4o",
              kind: "playlist"
            }
          ],
          tip: "Keep your weekly reflective journal & micro-project updated for an easy S/A+ grade."
        }
      ]
    },

    {
      code: "PCECL407",
      title: "Linear Integrated Circuits Lab",
      shortTitle: "LIC Lab",
      credits: 2,
      cie: 50,
      ese: 50,
      markSplit: "CIE 50 / ESE 50",
      category: "Lab",
      filterGroup: "Labs",
      type: "lab",
      accent: "amber",
      note: "Recommended Tool: LTspice",
      textbook: "LTspice Simulation + Hardware Lab Manual",
      recommendedTools: ["LTspice"],
      syllabusUrl: "https://ktuspecial.in/2024-scheme/ece/s4/",
      notesUrl: "https://ktuspecial.in/pcect403-linear-integrated-circuit-notes-2024-scheme/",
      pyqUrl: "https://ktuspecial.in/pyq/pcect403/",
      resources: [
        {
          label: "LTspice Free Simulator (Analog Devices)",
          url: "https://www.analog.com/en/resources/design-tools-and-calculators/ltspice-simulator.html",
          type: "Tool"
        },
        {
          label: "PCECT403 LIC Theory Notes",
          url: "https://ktuspecial.in/pcect403-linear-integrated-circuit-notes-2024-scheme/",
          type: "Notes"
        }
      ],
      modules: [
        {
          number: 1,
          title: "Experiments Checklist",
          isLabList: true,
          topics: [
            "Inverting & Non-inverting Op-Amp",
            "Summing/Difference Amp",
            "Integrator & Differentiator",
            "Schmitt Trigger",
            "Precision Rectifier",
            "RC Phase-Shift & Wien-Bridge Oscillator",
            "1st/2nd Order Active Filters",
            "IC 555 Astable & Monostable Multivibrators",
            "IC 723 Voltage Regulator"
          ],
          videos: [
            {
              channel: "KTU ECE CLASSROOM",
              title: "Complete LIC Reference Lectures",
              url: "https://www.youtube.com/playlist?list=PL2UV2EJdMQmhPSXF3YBFTYP2Pw2YiEmUl",
              kind: "playlist"
            }
          ],
          tip: "Simulate every circuit in LTspice before breadboarding — double-check dual supply pins (+15V / -15V) and IC 741 pin 4/7 orientation to avoid burning ICs."
        }
      ]
    },

    {
      code: "PCECL408",
      title: "Microcontrollers Lab",
      shortTitle: "MC Lab",
      credits: 2,
      cie: 50,
      ese: 50,
      markSplit: "CIE 50 / ESE 50",
      category: "Lab",
      filterGroup: "Labs",
      type: "lab",
      accent: "rose",
      note: "Recommended Tools: Keil µVision (C51) & Proteus / EdSim51",
      textbook: "Keil µVision (C51) & Proteus / EdSim51",
      recommendedTools: ["Keil µVision (C51)", "Proteus / EdSim51"],
      syllabusUrl: "https://ktuspecial.in/pbect404-microcontrollers-notes-ktu-ece-s4-2024-scheme/",
      notesUrl: "https://ktuspecial.in/pbect404-microcontrollers-notes-ktu-ece-s4-2024-scheme/",
      pyqUrl: "https://ktunotes.in/ktu-pbect404-question-papers-2024-scheme/",
      resources: [
        {
          label: "EdSim51 — Free 8051 Simulator",
          url: "https://edsim51.com/",
          type: "Tool"
        },
        {
          label: "PBECT404 Microcontrollers Notes & Model Papers",
          url: "https://ktuspecial.in/pbect404-microcontrollers-notes-ktu-ece-s4-2024-scheme/",
          type: "Notes"
        }
      ],
      modules: [
        {
          number: 1,
          title: "Experiments Checklist",
          isLabList: true,
          topics: [
            "8051 Arithmetic & Block Data Transfer (Assembly)",
            "Sorting/Largest-Smallest Array",
            "Code Conversion (BCD/HEX/ASCII)",
            "Software Delay & Square Wave via Timers",
            "LED/7-Segment/Keypad Interfacing",
            "16x2 LCD Interfacing",
            "Stepper Motor Control",
            "Serial UART Transmission/Reception"
          ],
          videos: [
            {
              channel: "Shastra Technical Institute",
              title: "8051 Microcontroller & Programming",
              url: "https://www.youtube.com/playlist?list=PLpOlX5FjW5ZDcarbzmybijF6yTm7rKY5d",
              kind: "playlist"
            }
          ],
          tip: "Always configure TH1 = 0xFD for 9600 baud at 11.0592 MHz crystal in UART experiments, and verify Port 0 pull-up resistors when simulating."
        }
      ]
    }
  ]
};
