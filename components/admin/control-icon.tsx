const paths = {
  undo: "M9 4 3 10l6 6M3 10h11a6 6 0 0 1 6 6v3",
  redo: "m15 4 6 6-6 6m6-6H10a6 6 0 0 0-6 6v3",
  copy: "M9 6V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M4 9h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z",
  check: "m4.5 12.5 5 5 10-11",
  eye: "M2 12Q6 4.5 12 4.5T22 12Q18 19.5 12 19.5T2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  hidden: "M3 3l18 18M9 5a11 11 0 0 1 3-.5q6 0 10 7.5l-2 3M5.5 6.5Q3.5 8.5 2 12q4 7.5 10 7.5 3 0 5.5-2M10 10a3 3 0 0 0 4 4",
  pen: "M3 21l5-1 13-13-4-4L4 16ZM14 6l4 4M12 21h9",
  add: "M5 12h14M12 5v14",
  close: "m6 6 12 12M6 18 18 6",
  up: "M12 20V4m-7 7 7-7 7 7",
  down: "M12 4v16m-7-7 7 7 7-7",
  prev: "m15 5-7 7 7 7",
  next: "m9 5 7 7-7 7",
  expand: "m5 9 7 7 7-7",
  search: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM15.5 15.5l5 5",
  refresh: "M21 5v5h-5M3 19v-5h5M3.8 9A8.6 8.6 0 0 1 18 6l3 4M3 14l3 4a8.6 8.6 0 0 0 14.2-3",
  connect: "M4 12h3l3-8 4 16 3-8h4",
  enter: "M20 5v8a2 2 0 0 1-2 2H4m5-5-5 5 5 5"
};

export function ControlIcon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
