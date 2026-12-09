import { updateTrail } from '../domain/progression';
import { updateBots } from './community';
import { cam, camTargetX, camTargetY, drawMobilePlaza, playerActor, remotePlayers } from './world';

// 5. ANIMATION LOOP
// =========================================================================
export let clockTime = 0;

export function tickPlaza() {
  requestAnimationFrame(tickPlaza);
  clockTime += 0.016;

  const dx = playerActor.targetX - playerActor.x;
  const dy = playerActor.targetY - playerActor.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 2) {
    const speed = 3.0;
    playerActor.x += (dx / dist) * Math.min(speed, dist);
    playerActor.y += (dy / dist) * Math.min(speed, dist);
    playerActor.walkFrame += 0.28;
  } else {
    playerActor.walkFrame = 0;
  }

  updateTrail(playerActor, dist > 2);
  if (playerActor.bubbleTimer > 0) playerActor.bubbleTimer--;
  if (playerActor.levelEffect && playerActor.levelEffect.timer > 0) {
    playerActor.levelEffect.timer--;
  }

  Object.values(remotePlayers).forEach(rp => {
    const rdx = (rp.targetX !== undefined ? rp.targetX : rp.x) - rp.x;
    const rdy = (rp.targetY !== undefined ? rp.targetY : rp.y) - rp.y;
    const rdist = Math.hypot(rdx, rdy);
    if (rdist > 2) {
      const rspeed = 2.9;
      rp.x += (rdx / rdist) * Math.min(rspeed, rdist);
      rp.y += (rdy / rdist) * Math.min(rspeed, rdist);
      rp.walkCycle = (rp.walkCycle || 0) + 0.28;
    } else {
      rp.walkCycle = 0;
    }
    updateTrail(rp, rdist > 2);
  });

  updateBots(clockTime);
  cam.x = camTargetX(); // lock camera directly to player
  cam.y = camTargetY();
  drawMobilePlaza(clockTime);
}

// =========================================================================
