// How sharp the 3D picture is drawn, from 1 (full) down to `least`. A slow device trades sharpness for smoothness, one step at a time.
// - Moments that say nothing about the device (loading, travelling) are not counted.
// - If even the lowest step makes nothing smoother, the picture is not what holds it back (battery savers hold web pages at 30 frames a
//   second): full sharpness comes back, and it is tried again much later.
// - When the device keeps up again, sharpness climbs back. A step that turns out too much waits twice as long before the next try.
const STEP = 0.8,
  SLOW = 23.5,
  GOOD = 19,
  WINDOW = 90;
export class Sharpness {
  constructor(set, least = 0.5) {
    this.set = set;
    this.least = least;
    this.k = 1;
    this.list = [];
    this.from = 0;
    this.good = 0;
    this.rest = 0;
    this.wait = 15;
    this.again = 120;
    this.raised = false;
  }
  to(k) {
    this.done = false;
    this.k = k > 0.99 ? 1 : k;
    this.list.length = 0;
    this.settle = 6;
    this.set(this.k);
  }
  // dt: seconds since the last frame; calm: nothing is loading
  frame(dt, calm = true) {
    this.rest -= dt;
    if (!calm || dt > 0.3) {
      this.list.length = 0;
      return;
    }
    if (this.settle > 0) {
      this.settle--;
      return;
    } // the first frames after a change are always slow
    this.list.push(dt * 1000);
    if (this.list.length < WINDOW) return;
    const a = this.list.sort((x, y) => x - y).slice(0, WINDOW * 0.9),
      ms = a.reduce((s, x) => s + x, 0) / a.length,
      secs = (ms * WINDOW) / 1000;
    this.list = [];
    if (ms > SLOW) {
      this.good = 0;
      if (this.raised) {
        this.raised = false;
        this.wait = Math.min(600, this.wait * 2);
        this.from = 0;
        return this.to(this.k * STEP);
      }
      if (this.rest > 0 || this.done) return;
      this.from ||= ms;
      if (this.k * STEP >= this.least) return this.to(this.k * STEP);
      if (ms > this.from * 0.9) {
        this.from = 0;
        this.rest = this.again;
        this.again = Math.min(1800, this.again * 3);
        if (this.k < 1) this.to(1);
      } else {
        this.from = 0;
        this.done = true;
      }
      return;
    }
    this.from = 0;
    if (this.raised) this.raised = false;
    if (ms > GOOD || this.k === 1) {
      this.good = 0;
      return;
    }
    this.good += secs;
    if (this.good > this.wait) {
      this.good = 0;
      this.raised = true;
      this.to(Math.min(1, this.k / STEP));
    }
  }
}
