// Design Bookmark motion model. A unit mass, with four integration steps per frame.
export function spring(value, stiffness, damping) {
  return {
    value, target: value, velocity: 0,
    advance(seconds) {
      const dt = Math.min(seconds, 1 / 30) / 4;
      for (let i = 0; i < 4; i++) {
        const force = stiffness * (this.target - this.value) - damping * this.velocity;
        this.velocity += force * dt;
        this.value += this.velocity * dt;
      }
      if (Math.abs(this.target - this.value) < .001 && Math.abs(this.velocity) < .01) {
        this.value = this.target;
        this.velocity = 0;
        return false;
      }
      return true;
    }
  };
}
