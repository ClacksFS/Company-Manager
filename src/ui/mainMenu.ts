import type { DomRefs } from '../dom';
import type { AppState } from '../state';
import { createInitialGaragesState, INITIAL_COMPANY_CAPITAL_EUR } from '../types/logistics';
import type { MusicPlayer } from '../utils/musicPlayer';
import type { WorldSystems } from '../world/mapLoader';
import {
  deleteSaveSlot,
  FLEET_COLORS,
  loadAllSaveSlots,
  loadSaveSlot,
  SAVE_SLOT_IDS,
  type CompanyProfile,
} from '../world/SaveManager';
import type { TutorialManager } from '../world/TutorialManager';

export interface MainMenuDeps {
  dom: DomRefs;
  state: AppState;
  world: WorldSystems;
  tutorial: TutorialManager;
  musicPlayer: MusicPlayer;
  openCargoGuideModal: () => void;
  enterGameWithProfile: (profile: CompanyProfile) => void;
}

export interface MainMenuController {
  refreshContinueButton: () => void;
}

export function createMainMenu(deps: MainMenuDeps): MainMenuController {
  const { dom, state, world, tutorial, musicPlayer } = deps;

  const syncMusicVolumeUi = (): void => {
    const pct = musicPlayer.getVolumePct();
    if (dom.settingMusicVolume) dom.settingMusicVolume.value = String(pct);
    if (dom.settingMusicVolumeValueEl) dom.settingMusicVolumeValueEl.textContent = `${pct}%`;
    if (dom.btnSettingMusicMute) {
      dom.btnSettingMusicMute.textContent = pct === 0 ? '🔇' : pct <= 35 ? '🔉' : '🔊';
      dom.btnSettingMusicMute.title = pct === 0 ? 'Ativar música' : 'Silenciar música';
    }
  };
  syncMusicVolumeUi();

  // Build fleet color swatches
  for (const colorOpt of FLEET_COLORS) {
    const swatch = document.createElement('button');
    swatch.type = 'button';
    swatch.className = `color-swatch-btn${colorOpt.hex === state.selectedFleetColor ? ' selected' : ''}`;
    swatch.style.background = colorOpt.hex;
    swatch.title = colorOpt.label;
    swatch.dataset.hex = colorOpt.hex;
    swatch.addEventListener('click', () => {
      state.selectedFleetColor = colorOpt.hex;
      for (const el of dom.fleetColorPickerEl.querySelectorAll('.color-swatch-btn')) {
        el.classList.toggle('selected', (el as HTMLButtonElement).dataset.hex === colorOpt.hex);
      }
    });
    dom.fleetColorPickerEl.appendChild(swatch);
  }

  const refreshContinueButton = (): void => {
    if (!dom.saveSlotsListEl) return;
    const allSlots = loadAllSaveSlots();
    dom.saveSlotsListEl.innerHTML = '';

    for (const slotId of SAVE_SLOT_IDS) {
      const saved = allSlots[slotId];
      const card = document.createElement('div');
      card.className = `save-slot-card${saved ? ' occupied' : ''}`;

      if (saved) {
        const vehCount = saved.ownedVehicleIds.length;
        const drvCount = saved.hiredDrivers.length;
        const ctrCount = saved.acceptedContracts.length;
        card.innerHTML = `
          <div class="save-slot-info">
            <span class="save-slot-tag">SLOT ${slotId} • ⭐ NV. ${saved.companyLevel} (${saved.xp} XP)</span>
            <strong>${saved.name}</strong>
            <span class="save-slot-meta">€ ${saved.money.toLocaleString('pt-BR')} • ${saved.completedDeliveries} entregas • ${vehCount} veículos • ${drvCount} motoristas${ctrCount > 0 ? ` • ${ctrCount} contratos` : ''}</span>
          </div>
          <div class="save-slot-actions">
            <button type="button" class="save-slot-btn play" data-slot-play="${slotId}">▶️ Continuar</button>
            <button type="button" class="save-slot-btn del" data-slot-del="${slotId}" title="Apagar Slot ${slotId}">🗑️</button>
          </div>
        `;
        card.querySelector(`[data-slot-play="${slotId}"]`)!.addEventListener('click', () => {
          state.activeSaveSlot = slotId;
          const fresh = loadSaveSlot(slotId);
          if (fresh) deps.enterGameWithProfile(fresh);
        });
        card.querySelector(`[data-slot-del="${slotId}"]`)!.addEventListener('click', () => {
          deleteSaveSlot(slotId);
          refreshContinueButton();
        });
      } else {
        card.innerHTML = `
          <div class="save-slot-info">
            <span class="save-slot-tag">SLOT ${slotId} • VAZIO</span>
            <strong>Espaço Disponível</strong>
            <span class="save-slot-meta">Inicie uma nova transportadora em La Albuera</span>
          </div>
          <div class="save-slot-actions">
            <button type="button" class="save-slot-btn new" data-slot-new="${slotId}">➕ Novo Jogo</button>
          </div>
        `;
        card.querySelector(`[data-slot-new="${slotId}"]`)!.addEventListener('click', () => {
          state.activeSaveSlot = slotId;
          if (dom.createSlotKickerEl) {
            dom.createSlotKickerEl.textContent = `NOVA TRANSPORTADORA • SLOT ${slotId}`;
          }
          dom.menuHomeViewEl.classList.add('hidden');
          dom.menuCreateViewEl.classList.remove('hidden');
          dom.companyNameInput.focus();
          tutorial.start('create_company');
        });
      }

      dom.saveSlotsListEl.appendChild(card);
    }
  };

  dom.btnBackFromCreate.addEventListener('click', () => {
    dom.menuCreateViewEl.classList.add('hidden');
    dom.menuHomeViewEl.classList.remove('hidden');
    tutorial.pauseDisplay();
  });

  dom.btnStartCompany.addEventListener('click', () => {
    const cleanName = dom.companyNameInput.value.trim() || 'Albuera Express';
    const cleanDriverName = dom.driverNameInput?.value.trim() || 'Motorista';
    deps.enterGameWithProfile({
      name: cleanName,
      driverName: cleanDriverName,
      colorHex: state.selectedFleetColor,
      money: INITIAL_COMPANY_CAPITAL_EUR,
      completedDeliveries: 0,
      legitSpecialCompleted: 0,
      companyLevel: 1,
      xp: 0,
      baseLevel: 1,
      garages: createInitialGaragesState(),
      ownedVehicleIds: [],
      vehicleHomes: [],
      vehicleUpgrades: [],
      hiredDrivers: [],
      acceptedContracts: [],
      skillLevels: {},
      activeVehicleId: null,
      tutorialCompleted: false,
      savedAt: new Date().toISOString(),
    });
  });

  dom.btnOpenCargoGuide?.addEventListener('click', deps.openCargoGuideModal);

  dom.btnOpenSettings.addEventListener('click', () => {
    if (world.gridHelper) dom.settingGridToggle.checked = world.gridHelper.visible;
    syncMusicVolumeUi();
    dom.menuHomeViewEl.classList.add('hidden');
    dom.menuSettingsViewEl.classList.remove('hidden');
  });

  dom.btnQuitGame?.addEventListener('click', () => {
    window.close();
  });

  dom.btnBackFromSettings.addEventListener('click', () => {
    dom.menuSettingsViewEl.classList.add('hidden');
    dom.menuHomeViewEl.classList.remove('hidden');
  });

  dom.settingGridToggle.addEventListener('change', () => {
    if (world.gridHelper) world.gridHelper.visible = dom.settingGridToggle.checked;
  });

  dom.settingMusicVolume?.addEventListener('input', () => {
    const nextPct = Number(dom.settingMusicVolume?.value ?? 10);
    musicPlayer.setVolumePct(nextPct);
    syncMusicVolumeUi();
  });

  dom.btnSettingMusicMute?.addEventListener('click', () => {
    musicPlayer.toggleMute();
    syncMusicVolumeUi();
  });

  dom.btnReplayTutorial?.addEventListener('click', () => {
    const slotProfile = loadSaveSlot(state.activeSaveSlot) ?? state.activeProfile;
    if (!slotProfile) {
      dom.menuSettingsViewEl.classList.add('hidden');
      dom.menuHomeViewEl.classList.remove('hidden');
      return;
    }
    dom.menuSettingsViewEl.classList.add('hidden');
    dom.menuHomeViewEl.classList.remove('hidden');
    deps.enterGameWithProfile({
      ...slotProfile,
      tutorialCompleted: false,
    });
  });

  return { refreshContinueButton };
}
