// What the pieces of main.js share (see SPLIT-PLAN.md). main.js lends its variables and functions
// to g, near its top, so a piece in a file of its own can use them (g.player) and change them
// (g.hit = null). Never import main.js itself: it'd go round in a circle.
export const g = {};

export const $ = id => document.getElementById(id);
