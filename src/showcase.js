// Puts a crew-screen plan onto the rig. Feet and the dribbling hand are solved backwards from where they have to be,
// so the hips can move freely without the shoes sliding or the ball leaving the palm.
import * as THREE from 'three';
import { J } from './body.js';
import { feature, ballY, palmY, RIGHT, LEFT, dropOf } from './routine.js';

const V = () => new THREE.Vector3(), Qn = () => new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), E = new THREE.Euler(), M = new THREE.Matrix4();
const d = V(), n = V(), c = V(), v = V(), w = V(), qa = Qn(), qb = Qn(), ANKLE = J.hip - J.knee - J.ankle;
const frame = (x, y, z, q) => q.setFromRotationMatrix(M.makeBasis(x, y, z));

// Two bones hanging down -y from `from`, bent so the tip lands on `to`. bend is 1 for knees and -1 for elbows; pole is the way the joint points.
function limb(from, to, a, b, pole, bend, upper, lower) {
  d.copy(to).sub(from); let L = d.length(); d.normalize();
  // Ease into a full stretch, or the joint snaps as it straightens.
  const max = (a + b) * 0.995, soft = max * (bend > 0 ? 0.02 : 0.07); if (L > max - soft) L = max - soft * Math.exp((max - soft - L) / soft);
  const k = Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - L * L) / (2 * a * b))));
  v.set(0, -a - b * Math.cos(k), -bend * b * Math.sin(k)).normalize(); w.crossVectors(X, v);
  frame(X, v, w, qa).invert();
  n.crossVectors(pole, d).multiplyScalar(bend).normalize(); c.crossVectors(n, d);
  frame(n, d, c, upper).multiply(qa);
  lower.copy(upper).multiply(qb.setFromAxisAngle(X, bend * k));
}
// Hand with the fingers along f and the palm facing p. The palm is the inner side: -x on the left hand, +x on the right.
const hx = V(), hy = V(), hz = V();
function hand(f, p, s, out) {
  hy.copy(f).normalize().negate(); hx.copy(p).addScaledVector(hy, -p.dot(hy)).normalize().multiplyScalar(-s); hz.crossVectors(hx, hy);
  return frame(hx, hy, hz, out);
}

const qBody = Qn(), qTorso = Qn(), qHead = Qn(), up = Qn(), lo = Qn(), qh = Qn(), inv = Qn(), fk = Qn();
const pBody = V(), pTorso = V(), pHead = V(), joint = V(), goal = V(), pole = V(), fingers = V(), palm = V(), fore = V();
const local = (bone, parent, world) => bone.quaternion.copy(inv.copy(parent).invert()).multiply(world);

const PAIRS = ['Sh', 'El', 'Wr', 'Fi', 'Ix', 'Hip', 'Kn', 'An'], flip = (q) => q.set(q.x, -q.y, -q.z, q.w);
// Swap left and right, for a player whose left hand has the ball. Everything here is written right-handed.
export function mirror(b, ball) {
  for (const k of ['body', 'torso', 'head']) flip(b[k].quaternion);
  for (const k of PAIRS) { const l = b['l' + k].quaternion, r = b['r' + k].quaternion; qa.copy(l); l.copy(flip(r)); r.copy(flip(qa)); }
  b.body.position.x *= -1; if (ball) ball.x *= -1;
}

// Pose `baller` for the moment `time` and write the ball's centre, in rig space, to `ball`. Returns the plan.
export const show = (baller, slot, time, ball) => solve(baller, slot, feature(slot, baller.def, time), ball);
export function solve(baller, slot, P, ball) {
  const b = baller.b, r = 0.17 / baller.root.scale.y;
  pBody.set(P.hips.x, J.body + P.hips.y, P.hips.z); qBody.setFromEuler(E.set(P.hips.pitch, P.hips.yaw, P.hips.roll, 'YXZ'));
  b.body.position.copy(pBody); b.body.quaternion.copy(qBody);
  b.torso.quaternion.setFromEuler(E.set(P.chest.pitch, P.chest.yaw, P.chest.roll, 'YXZ')); qTorso.copy(qBody).multiply(b.torso.quaternion);
  pTorso.copy(b.torso.position).applyQuaternion(qBody).add(pBody); pHead.copy(b.head.position).applyQuaternion(qTorso).add(pTorso);
  // The neck cancels most of what the chest does, so the head stays level while the body works.
  qHead.setFromEuler(E.set(P.head.pitch, P.head.yaw, P.head.roll, 'YXZ')).slerp(qTorso, 0.12); local(b.head, qTorso, qHead);

  for (const [k, s, foot] of [['r', -1, P.feet[0]], ['l', 1, P.feet[1]]]) {
    // Legs: the heel lifts around the ball of the foot.
    const lift = Math.sin(foot.heel);
    goal.set(foot.x, ANKLE + foot.y + 0.13 * lift, foot.z + 0.05 * lift);
    joint.copy(b[k + 'Hip'].position).applyQuaternion(qBody).add(pBody);
    pole.set(Math.sin(foot.yaw * 0.85), 0, Math.cos(foot.yaw * 0.85));
    limb(joint, goal, J.knee, J.ankle, pole, 1, up, lo);
    local(b[k + 'Hip'], qBody, up); local(b[k + 'Kn'], up, lo);
    local(b[k + 'An'], lo, qh.setFromEuler(E.set(foot.heel, foot.yaw, 0, 'YXZ')));
  }

  // Push height comes from the shoulder, so tall and low stances both reach the ball.
  const push = (1.575 - dropOf(slot, baller.def) - [0.06, 0.03, 0.01][slot]) - 0.41 - r - 0.03 - P.ball.low;
  const T = P.toss; ball.set(P.ball.x, T?.fall != null ? T.top + (r - T.top) * T.fall : T?.y ?? ballY(P.phase, r, push), P.ball.z);
  for (const [k, s, h] of [['r', -1, RIGHT], ['l', 1, LEFT]]) {
    const on = P.hands[h], a = h === LEFT ? P.free.arm : P.spare, sh = b[k + 'Sh'], el = b[k + 'El'], wr = b[k + 'Wr'];
    const wrist = h === LEFT ? P.free.wrist : [0, 0.2, 0], curl = h === LEFT ? P.free.curl : 0.3, index = h === LEFT ? P.free.index : 0.2;
    sh.rotation.set(a[0], -s * a[2], s * a[1]); el.rotation.set(a[3], 0, 0); wr.rotation.set(wrist[0], s * wrist[1], s * wrist[2]);
    const pull = (weight, lead) => {          // solve this arm for goal / fingers / palm and lay it over the free pose
      joint.copy(sh.position).applyQuaternion(qTorso).add(pTorso);
      limb(joint, goal, J.elbow, J.wrist, pole, -1, up, lo);
      fk.copy(sh.quaternion); local(sh, qTorso, up); sh.quaternion.slerpQuaternions(fk, qh.copy(sh.quaternion), weight);
      fk.copy(el.quaternion); local(el, up, lo); el.quaternion.slerpQuaternions(fk, qh.copy(el.quaternion), weight);
      fore.set(0, -1, 0).applyQuaternion(lo); fingers.lerp(fore, lead).normalize();
      hand(fingers, palm, s, up); fk.copy(wr.quaternion); local(wr, lo, up); wr.quaternion.slerpQuaternions(fk, qh.copy(wr.quaternion), weight);
    };
    if (h === LEFT && P.free.reachK > 0) {
      const R = P.free.reach, onHead = R.from === 'head';
      goal.fromArray(R.at).applyQuaternion(onHead ? qHead : qTorso).add(onHead ? pHead : pTorso);
      pole.fromArray(R.elbow || [0.8, -0.6, -0.25]).applyQuaternion(qTorso); fingers.fromArray(R.fingers).applyQuaternion(qTorso); palm.fromArray(R.palm).applyQuaternion(qTorso);
      pull(P.free.reachK, 0.2);
    }
    if (on > 0) {
      const flick = Math.exp(-(((P.phase - 0.46) / 0.11) ** 2));
      const [px, pz] = P.palm[h], rear = Math.max(0, Math.min(1, (0.24 - pz) / 0.4));
      // Fingers ride forward over the ball and snap down as it leaves. Behind the hip they hang down and the palm turns in.
      fingers.set(-s * 0.12, -0.22 - 0.5 * flick, 1).lerp(v.set(-s * 0.3, -0.95, 0.05), rear).normalize(); palm.set(-s * 0.18, -1, -0.12).lerp(v.set(-s * 0.8, -0.6, 0.05), rear).normalize();
      goal.set(px, palmY(P.phase, r, push), pz);
      // Tossing it, the palm is underneath. It rolls over, thumb side up, to meet the ball off the floor.
      if (T) { const roll = Math.PI * T.over; goal.y = T.hand + (push - T.hand) * T.over; palm.set(-s * (Math.sin(roll) + 0.18 * T.over), Math.cos(roll), -0.12 * T.over).normalize(); fingers.set(s * 0.25 * (1 - T.over) - s * 0.12 * T.over, 0.12 - 0.34 * T.over, 1).normalize(); }
      goal.addScaledVector(palm, -(r + 0.022)).addScaledVector(fingers, -0.085);
      pole.set(s * 0.75, -0.1, -0.7);
      pull(on, 0.25);
    }
    const c1 = curl + (0.12 - curl) * on, i1 = Math.min(c1, index + (0.08 - index) * on);
    b[k + 'Fi'].rotation.z = -s * c1 * 1.85; b[k + 'Ix'].rotation.z = -s * i1 * 1.85;
  }
  return P;
}
