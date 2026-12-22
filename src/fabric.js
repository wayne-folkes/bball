import { shortDrop } from './body.js';

// A damped follower for each loose edge. Drive it with pose changes in rig space,
// so neither the camera nor the selector moving the player can throw the fabric.
function follower(rate) {
  let previous, position = 0, speed = 0;
  return (input, dt) => {
    if (previous === undefined || dt > 0.12) {
      previous = input;
      position = speed = 0;
    }
    if (dt <= 0) return position;
    // Integrate in small steps even on a slow frame. Sudden deceleration
    // carries the edge past neutral, then the spring pulls it back.
    const steps = Math.ceil(dt * 120), h = dt / steps;
    const velocity = (input - previous) / dt;
    previous = input;
    for (let i = 0; i < steps; i++) {
      speed -= (rate * rate * position + rate * (0.96 * speed + velocity)) * h;
      position += speed * h;
    }
    return position;
  };
}

export function fabric(b, def) {
  const shift = follower(14), lift = follower(18), turn = follower(12);
  const give = def.fit.top === 'hoodie' ? 0.46 : def.wear?.baggy ? 1.15 : 0.9;
  const slack = def.fit.short < 0.3 ? 0.32 : 1;
  const drop = shortDrop(def), hang = Math.min(0.49, Math.max(0, (def.fit.short - 0.42) * 1.75));
  const thigh = b.body.quaternion.clone();
  const forward = ({ x, y, z, w }) => -2 * (y * z + w * x);
  const legs = ['l', 'r'].map((side) => ({
    hip: b[side + 'Hip'], arm: b[side + 'Sh'], shorts: b[side + 'Short'], cuff: b[side + 'Cuff'],
    stride: follower(17), sweep: follower(21),
  }));
  return (dt) => {
    const x = Math.tanh(shift(b.body.position.x, dt) * 14) * give;
    const y = Math.tanh(lift(b.body.position.y, dt) * 18) * give;
    const twist = Math.tanh(turn(b.body.rotation.y + b.torso.rotation.y, dt) * 4) * give;
    b.hem.position.set(0.035 * x, 0.022 * y, 0.012 * Math.abs(x));
    b.hem.rotation.set(-0.07 * y, 0.18 * twist, 0.12 * x);
    b.hem.scale.set(1 + 0.05 * Math.abs(twist), 1, 1 + 0.08 * Math.abs(y));
    for (const { hip, arm, shorts, cuff, stride, sweep } of legs) {
      // Use the forward component of the limb direction to avoid angle wraps.
      const swing = Math.tanh(stride(forward(hip.quaternion), dt) * 6);
      // Gravity in thigh space. The front lip falls when a knee comes up.
      // Rotate about the opening, not the hip, so the thigh stays inside.
      const { x: qx, y: qy, z: qz, w: qw } = thigh.multiplyQuaternions(b.body.quaternion, hip.quaternion);
      const tilt = hang * 2 * (qy * qz - qw * qx);
      shorts.rotation.set(tilt - 0.055 * swing * slack, 0.08 * twist * slack, 0.042 * x * slack);
      shorts.position.set(0, drop, 0).applyQuaternion(shorts.quaternion);
      shorts.position.y -= drop;
      shorts.scale.y = 1 - slack * (0.04 * y + 0.035 * Math.abs(swing));
      cuff.rotation.x = -0.09 * Math.tanh(sweep(forward(arm.quaternion), dt) * 5);
      cuff.scale.y = 1 - 0.05 * y;
    }
  };
}
