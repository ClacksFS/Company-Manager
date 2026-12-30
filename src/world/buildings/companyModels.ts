import * as THREE from 'three';
import type { CompanySector } from '../DeliveryLocationsConfig.ts';
import {
  createDetailedTree,
  createParkedSedan,
  createStreetLamp,
} from './shared.ts';


/**
 * High-detail Specialized Company models (3 distinct architectural variations + 3 facade palettes)
 * fitting cleanly inside the validated 15m x 11.5m company footprint (radius 9.8m).
 */
export function buildDetailedCompanyModel(
  sector: CompanySector | undefined,
  accentHex = 0xf59e0b,
  colorVariant: 0 | 1 | 2 = 0,
): THREE.Group {
  const g = new THREE.Group();
  const accentMat = new THREE.MeshLambertMaterial({ color: accentHex });
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const glassMat = new THREE.MeshLambertMaterial({ color: 0x38bdf8 });
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  const isIndustrial =
    sector === 'solventes' ||
    sector === 'gas_glp' ||
    sector === 'lubrificantes' ||
    sector === 'quimicos_agua' ||
    sector === 'container_logistica' ||
    sector === 'container_industrial';

  const isCommercial =
    sector === 'encomendas' ||
    sector === 'eletrodomesticos' ||
    sector === 'escritorio' ||
    sector === 'vestuario' ||
    sector === 'farmaceuticos';

  // Common paved compound (15m x 11.5m) with 3 marked bays in front (+Z)
  const lotColor = isIndustrial ? 0x4b5563 : isCommercial ? 0x434b57 : 0x525b68;
  const lot = new THREE.Mesh(
    new THREE.BoxGeometry(15.0, 0.24, 11.5),
    new THREE.MeshLambertMaterial({ color: lotColor }),
  );
  lot.position.y = 0.12;
  g.add(lot);

  const curbMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
  const curbBack = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.34, 0.28), curbMat);
  curbBack.position.set(0, 0.2, -5.65);
  g.add(curbBack);

  for (let i = 0; i <= 3; i++) {
    const lx = -6.0 + i * 3.0;
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 3.6), stripeMat);
    line.position.set(lx, 0.26, 3.5);
    g.add(line);
  }

  if (isCommercial) {
    // === VARIATION 1: Modern Retail / Clinic / Commercial Showroom ===
    const wallPalette = [0xf6f3ec, 0xe8eef5, 0xf3e7d8];
    const wallMat = new THREE.MeshLambertMaterial({ color: wallPalette[colorVariant] });

    // Front concrete sidewalk apron
    const sidewalk = new THREE.Mesh(
      new THREE.BoxGeometry(14.4, 0.3, 1.8),
      new THREE.MeshLambertMaterial({ color: 0xdbe2ea }),
    );
    sidewalk.position.set(0, 0.15, 0.85);
    g.add(sidewalk);

    // Main 2-story commercial building
    const mainH = colorVariant === 1 ? 5.2 : 4.7;
    const body = new THREE.Mesh(new THREE.BoxGeometry(12.8, mainH, 5.8), wallMat);
    body.position.set(0, mainH * 0.5 + 0.24, -2.55);
    g.add(body);

    // Upper brand fascia + crisp white cornice trim
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(13.1, 0.88, 6.05), accentMat);
    fascia.position.set(0, mainH - 0.15, -2.55);
    g.add(fascia);

    const roofPad = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 0.2, 5.2),
      new THREE.MeshLambertMaterial({ color: 0x64748b }),
    );
    roofPad.position.set(0, mainH + 0.3, -2.55);
    g.add(roofPad);

    // Decorative vertical facade fins
    for (const fx of [-5.8, -2.2, 2.2, 5.8]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.28, mainH - 0.4, 0.36), accentMat);
      fin.position.set(fx, mainH * 0.5 + 0.1, 0.42);
      g.add(fin);
    }

    // Large glass storefront windows with mullions (ground + upper floor)
    for (const sx of [-4.0, 4.0]) {
      const lowerWin = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.05, 0.16), glassMat);
      lowerWin.position.set(sx, 1.55, 0.38);
      g.add(lowerWin);
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.1, 0.22), darkMetal);
      mullion.position.set(sx, 1.55, 0.4);
      g.add(mullion);

      const upperWin = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.15, 0.16), glassMat);
      upperWin.position.set(sx, 3.55, 0.38);
      g.add(upperWin);
    }

    // Central entrance awning + pillars + double glass doors
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.26, 1.55), accentMat);
    canopy.position.set(0, 2.95, 1.05);
    g.add(canopy);
    for (const px of [-1.75, 1.75]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.65, 8), darkMetal);
      pillar.position.set(px, 1.6, 1.65);
      g.add(pillar);
    }
    const doors = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.25, 0.18), glassMat);
    doors.position.set(0, 1.45, 0.4);
    g.add(doors);

    // Rooftop signboard plaque + HVAC fan box
    const signFrame = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.95, 0.32), accentMat);
    signFrame.position.set(0, mainH + 0.82, 0.25);
    g.add(signFrame);
    const signFace = new THREE.Mesh(
      new THREE.BoxGeometry(4.7, 0.62, 0.36),
      new THREE.MeshLambertMaterial({ color: 0xffffff }),
    );
    signFace.position.set(0, mainH + 0.82, 0.25);
    g.add(signFace);

    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.68, 1.4),
      new THREE.MeshLambertMaterial({ color: 0xcbd5e1 }),
    );
    hvac.position.set(-3.6, mainH + 0.65, -2.8);
    g.add(hvac);

    // 1 parked customer car + street lamp + ornamental tree
    const carColors = [0x3b82f6, 0xef4444, 0xf8fafc];
    const car = createParkedSedan(carColors[colorVariant]);
    car.position.set(-4.5, 0.24, 3.5);
    car.rotation.y = Math.PI;
    g.add(car);

    const lamp = createStreetLamp();
    lamp.position.set(6.4, 0.24, 2.2);
    lamp.rotation.y = -Math.PI * 0.5;
    g.add(lamp);

    const shrub = createDetailedTree(0.45);
    shrub.position.set(6.3, 0.24, 4.4);
    g.add(shrub);

    return g;
  }

  if (isIndustrial) {
    // === VARIATION 2: Industrial / Chemical / Water Plant / Container Terminal ===
    const wallPalette = [0xdce3ec, 0xe7e1d5, 0xd4dde5];
    const wallMat = new THREE.MeshLambertMaterial({ color: wallPalette[colorVariant] });

    // Yellow safety stripe along front bay edge
    const safetyStrip = new THREE.Mesh(
      new THREE.BoxGeometry(14.6, 0.04, 0.26),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    safetyStrip.position.set(0, 0.26, 1.45);
    g.add(safetyStrip);

    // Industrial control & operations building on the left (-X)
    const hall = new THREE.Mesh(new THREE.BoxGeometry(7.6, 4.3, 5.4), wallMat);
    hall.position.set(-3.2, 2.38, -2.55);
    g.add(hall);

    const parapet = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.55, 5.7), darkMetal);
    parapet.position.set(-3.2, 4.55, -2.55);
    g.add(parapet);

    const band = new THREE.Mesh(new THREE.BoxGeometry(7.78, 0.65, 5.56), accentMat);
    band.position.set(-3.2, 3.72, -2.55);
    g.add(band);

    // Control room windows + heavy steel roll-up door
    const ctrlWin = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.05, 0.18), glassMat);
    ctrlWin.position.set(-4.6, 2.45, 0.2);
    g.add(ctrlWin);

    const gate = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 0.2), darkMetal);
    gate.position.set(-1.1, 1.52, 0.2);
    g.add(gate);

    if (sector === 'container_logistica' || sector === 'container_industrial') {
      // Stacked maritime containers + yellow mini gantry crane frame
      const c1 = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 2.1, 4.8),
        new THREE.MeshLambertMaterial({ color: 0x0284c7 }),
      );
      c1.position.set(3.2, 1.29, -2.2);
      g.add(c1);

      const c2 = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 2.1, 4.8),
        new THREE.MeshLambertMaterial({ color: 0xea580c }),
      );
      c2.position.set(5.7, 1.29, -2.2);
      g.add(c2);

      const c3 = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 2.1, 4.8),
        new THREE.MeshLambertMaterial({ color: 0x0d9488 }),
      );
      c3.position.set(4.45, 3.42, -2.2);
      g.add(c3);

      // Yellow gantry frame spanning the container yard
      const craneMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
      for (const [cx, cz] of [[1.65, -4.6], [1.65, 0.3], [7.0, -4.6], [7.0, 0.3]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.4, 0.28), craneMat);
        leg.position.set(cx, 2.94, cz);
        g.add(leg);
      }
      for (const cz of [-4.6, 0.3]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(5.65, 0.35, 0.32), craneMat);
        beam.position.set(4.32, 5.55, cz);
        g.add(beam);
      }
      const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 5.1), craneMat);
      trolley.position.set(4.45, 5.72, -2.15);
      g.add(trolley);
    } else if (sector === 'quimicos_agua') {
      // Water treatment clarifier basin + twin stainless filtration tanks + overhead pipe bridge
      const basinWall = new THREE.Mesh(
        new THREE.CylinderGeometry(2.55, 2.65, 1.45, 16),
        new THREE.MeshLambertMaterial({ color: 0xcbd5e1 }),
      );
      basinWall.position.set(4.2, 0.96, -2.4);
      g.add(basinWall);

      const basinWater = new THREE.Mesh(
        new THREE.CylinderGeometry(2.28, 2.28, 1.32, 16),
        new THREE.MeshLambertMaterial({ color: 0x0ea5e9 }),
      );
      basinWater.position.set(4.2, 1.05, -2.4);
      g.add(basinWater);

      const scraperBridge = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.22, 0.42), darkMetal);
      scraperBridge.position.set(4.2, 1.82, -2.4);
      g.add(scraperBridge);

      const tankMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
      for (const tz of [1.8, 3.8]) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 3.8, 12), tankMat);
        tank.position.set(5.6, 2.14, tz);
        g.add(tank);
        const tBand = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.38, 12), accentMat);
        tBand.position.set(5.6, 2.75, tz);
        g.add(tBand);
      }

      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 6.2, 8), darkMetal);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(1.6, 3.5, -2.4);
      g.add(pipe);
    } else {
      // Chemical / GLP / Lubricants: twin vertical silos + horizontal pressurized tank + exhaust stack
      const tankMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
      for (const tx of [2.6, 5.4]) {
        const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 4.6, 12), tankMat);
        silo.position.set(tx, 2.54, -2.8);
        g.add(silo);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.15, 0.55, 12), tankMat);
        cap.position.set(tx, 5.1, -2.8);
        g.add(cap);
        const sBand = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.45, 12), accentMat);
        sBand.position.set(tx, 3.1, -2.8);
        g.add(sBand);
      }

      const hTank = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 3.8, 12), tankMat);
      hTank.rotation.z = Math.PI / 2;
      hTank.position.set(4.1, 1.45, 0.15);
      g.add(hTank);

      const pipeBridge = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.24, 0.28), darkMetal);
      pipeBridge.position.set(1.8, 4.15, -2.8);
      g.add(pipeBridge);

      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 6.2, 10), darkMetal);
      stack.position.set(-5.8, 3.3, -4.4);
      g.add(stack);
    }

    const lamp = createStreetLamp();
    lamp.position.set(-6.5, 0.24, 2.6);
    lamp.rotation.y = Math.PI * 0.5;
    g.add(lamp);

    return g;
  }

  // === VARIATION 3: Logistics / Cold-Storage / Distribution Center ===
  const wallPalette = [0xeef2f6, 0xe1e8ef, 0xf2ede4];
  const wallMat = new THREE.MeshLambertMaterial({ color: wallPalette[colorVariant] });

  // Main distribution hall with dark lower plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(9.8, 1.0, 5.8),
    new THREE.MeshLambertMaterial({ color: 0x64748b }),
  );
  plinth.position.set(-2.0, 0.74, -2.35);
  g.add(plinth);

  const hall = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.9, 5.6), wallMat);
  hall.position.set(-2.0, 3.05, -2.35);
  g.add(hall);

  const cornice = new THREE.Mesh(new THREE.BoxGeometry(9.95, 0.72, 5.95), accentMat);
  cornice.position.set(-2.0, 4.78, -2.35);
  g.add(cornice);

  // Raised roof skylight monitor
  const skylight = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 0.65, 2.1),
    new THREE.MeshLambertMaterial({ color: 0x94a3b8 }),
  );
  skylight.position.set(-2.0, 5.42, -2.35);
  g.add(skylight);

  // Dual rooftop chiller / cold-storage fans
  const hvacMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
  for (const hx of [-4.6, 0.5]) {
    const unit = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.75, 1.4), hvacMat);
    unit.position.set(hx, 5.48, -3.9);
    g.add(unit);
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 10), darkMetal);
    fan.position.set(hx, 5.88, -3.9);
    g.add(fan);
  }

  // Two recessed loading dock doors + concrete ramp + stacked pallets
  const ramp = new THREE.Mesh(
    new THREE.BoxGeometry(8.4, 0.36, 1.3),
    new THREE.MeshLambertMaterial({ color: 0x94a3b8 }),
  );
  ramp.position.set(-2.0, 0.42, 1.05);
  g.add(ramp);

  for (const dx of [-4.1, 0.1]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.55, 0.2), darkMetal);
    door.position.set(dx, 1.72, 0.5);
    g.add(door);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.18, 0.9), accentMat);
    canopy.position.set(dx, 3.12, 0.85);
    g.add(canopy);
  }

  const palletMat = new THREE.MeshLambertMaterial({ color: 0xc28b4c });
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.9), palletMat);
  p1.position.set(-6.0, 1.0, 1.05);
  g.add(p1);
  const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.7, 0.85), new THREE.MeshLambertMaterial({ color: 0xd9a05b }));
  p2.position.set(-6.0, 1.72, 1.05);
  g.add(p2);

  // Attached 2-story glass dispatch office on the right (+X)
  const office = new THREE.Mesh(new THREE.BoxGeometry(4.0, 4.1, 4.8), wallMat);
  office.position.set(4.9, 2.29, -2.55);
  g.add(office);

  const officeBand = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.5, 5.0), accentMat);
  officeBand.position.set(4.9, 4.15, -2.55);
  g.add(officeBand);

  const officeWin1 = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.05, 0.18), glassMat);
  officeWin1.position.set(4.9, 1.65, -0.1);
  g.add(officeWin1);
  const officeWin2 = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.05, 0.18), glassMat);
  officeWin2.position.set(4.9, 3.1, -0.1);
  g.add(officeWin2);

  // Corner street lamp + yellow safety bollards
  const lamp = createStreetLamp();
  lamp.position.set(6.5, 0.24, 1.4);
  lamp.rotation.y = -Math.PI * 0.5;
  g.add(lamp);

  const bollardMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
  for (const bx of [-6.3, 2.3]) {
    const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.75, 8), bollardMat);
    bol.position.set(bx, 0.62, 1.75);
    g.add(bol);
  }

  return g;
}
