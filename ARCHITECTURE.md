# ARCHITECTURE.md — La Albuera Company Manager

Jogo web 3D de gestão logística ambientado em **La Albuera (Badajoz, Espanha)**, construído com **TypeScript + Vite + Three.js**.

> **Regra permanente**: Sempre que um arquivo for criado, movido, renomeado, removido ou quando um sistema mudar de responsabilidade, atualize este `ARCHITECTURE.md` na mesma tarefa.

---

## 1. Mapa de Pastas e Módulos

### Entrada, Infraestrutura e Loop (`src/`)
- [src/main.ts](file:///d:/Company%20manager/src/main.ts) — Porta de entrada (~230 linhas): inicializa `dom`, `state`, `scene`, carrega o mundo, instancia os controllers de UI via *factories* sem imports circulares e inicia o `gameLoop`.
- [src/dom.ts](file:///d:/Company%20manager/src/dom.ts) — `getDomRefs()`: coleta e tipa todas as referências do DOM uma única vez.
- [src/state.ts](file:///d:/Company%20manager/src/state.ts) — `createAppState()`: objeto único `AppState` com todo o estado mutável compartilhado (perfil ativo, slot de save, abas de modais, contrato selecionado, contratação de motorista, velocidade e flags DEV).
- [src/scene.ts](file:///d:/Company%20manager/src/scene.ts) — `createSceneContext()`: cria `WebGLRenderer`, `Scene`, `PerspectiveCamera`, iluminação, `SkyDayNightSystem`, `CameraController`, `LabelManager`, resize e bússola.
- [src/gameSession.ts](file:///d:/Company%20manager/src/gameSession.ts) — `createGameSession()`: gerencia entrada no jogo, persistência automática nos 3 slots (`SaveManager`), sincronização da frota 3D e retorno limpo ao Menu Principal.
- [src/gameLoop.ts](file:///d:/Company%20manager/src/gameLoop.ts) — `startGameLoop()`: loop `requestAnimationFrame` (física/simulação, contratos, motoristas autônomos, modo DEV Auto-Play, ciclo dia/noite, LOD por distância da câmera, render Three.js, pins GPS 2D do jogador e motoristas, FPS e bússola).

### Interfaces de Usuário (`src/ui/`)
- [src/ui/hud.ts](file:///d:/Company%20manager/src/ui/hud.ts) — HUD em jogo, troca de câmeras (`overview`/`chase`/`interior`), barra rolável de **Funcionários** no topo direito com câmera individual, velocidade `1x–50x`, atalhos de teclado (`M`, `T`, `L`, `H`, `G`, `1–3`, `C`, `Esc`), toasts de nível e cards de carregamento/entrega.
- [src/ui/mainMenu.ts](file:///d:/Company%20manager/src/ui/mainMenu.ts) — Menu Principal 3D, gerenciamento dos 3 slots de save, criação de transportadora (nome + cor da frota), configurações (grade, volume da música, rever tutorial), atalho para o Índice de Cargas e botão **Sair do Jogo**.
- [src/ui/cargoGuideModal.ts](file:///d:/Company%20manager/src/ui/cargoGuideModal.ts) — Modal **Índice de Cargas & Logística** acessível no Menu Principal listando todas as 27 cargas, locais de entrega, implemento, CNH mínima e caminhões compatíveis.
- [src/ui/shopModal.ts](file:///d:/Company%20manager/src/ui/shopModal.ts) — Concessionária (compra de múltiplas unidades do mesmo modelo), frota própria e painel de evolução da Sede (Nv. 1–9).
- [src/ui/cargoModal.ts](file:///d:/Company%20manager/src/ui/cargoModal.ts) — Carregamento da doca da Sede vinculado exclusivamente aos contratos aceitos no Armazém + `launchContractTrip()`.
- [src/ui/contractsModal.ts](file:///d:/Company%20manager/src/ui/contractsModal.ts) — Central de Contratos (Ofertas com flutuação de preço, Armazém da Sede) e diálogo de visita presencial ao Supermercado do Legit.
- [src/ui/fleetMapModal.ts](file:///d:/Company%20manager/src/ui/fleetMapModal.ts) — Mapa da Frota em largura total com canvas 2D e submenus flutuantes ao passar o mouse em cada pin (Visitar / Gerenciar).
- [src/ui/garageModals.ts](file:///d:/Company%20manager/src/ui/garageModals.ts) — Modal **Gerenciamento de Garagens** em 2 colunas (lista numerada, vagas com fotos/motoristas, upgrades inline) e escolha de garagem na compra.
- [src/ui/baseUpgradeModal.ts](file:///d:/Company%20manager/src/ui/baseUpgradeModal.ts) — Modal dedicado **Evolução da Sede (Nv. 1–9)** no mesmo padrão visual em 2 colunas.
- [src/ui/contactsModal.ts](file:///d:/Company%20manager/src/ui/contactsModal.ts) — Modal dedicado **Contatos** (acessado via **Empresa → Contatos**) no mesmo padrão em 2 colunas para gerenciar parceiros e agendar visitas presenciais.
- [src/ui/skillTreeModal.ts](file:///d:/Company%20manager/src/ui/skillTreeModal.ts) — Modal modular **Árvore de Habilidades** (acessado via **Empresa → Habilidades** ou tecla `H`), com visual vertical em medalhões (fundo Nano Banana), 1 ponto por nível, bônus de +0,5% em dinheiro/XP, **Habilitação CNH do jogador (`B` → `C` → `C+E`)** e linha extensa com os 27 tipos de carga do jogo (exigindo veículo compatível).
- [src/ui/driversModal.ts](file:///d:/Company%20manager/src/ui/driversModal.ts) — Agência de Motoristas em 3 passos (Recrutar → Garagem → Veículo) + aba Minha Equipe.

### Mundo 3D e Simulação (`src/world/`)
- [src/world/mapLoader.ts](file:///d:/Company%20manager/src/world/mapLoader.ts) — Carrega `/maps/manifest.json` e regiões e instancia todos os sistemas 3D.
- [src/world/DeliverySystem.ts](file:///d:/Company%20manager/src/world/DeliverySystem.ts) — Navegação A* do veículo ativo, paradas múltiplas, faróis noturnos, frota estacionada na Sede e LOD de empresas/fazendas.
- [src/world/ContractSystem.ts](file:///d:/Company%20manager/src/world/ContractSystem.ts) + [src/world/ContractConfig.ts](file:///d:/Company%20manager/src/world/ContractConfig.ts) — Contratos dinâmicos, níveis infinitos/XP, missões especiais (10–15 min) e bônus de 5% XP.
- [src/world/DriverSystem.ts](file:///d:/Company%20manager/src/world/DriverSystem.ts) — Motoristas contratados dirigindo vans 3D pelas ruas A* com CNH (`B`, `C`, `C+E`), comissão + salário crescente por nível, XP/habilidades próprias, troca de veículo e pins GPS azuis.
- [src/world/OfflineProgress.ts](file:///d:/Company%20manager/src/world/OfflineProgress.ts) — Módulo isolado de progresso offline: calcula entregas concluídas pelos motoristas no tempo decorrido enquanto o jogo esteve fechado.
- [src/world/GarageSystem.ts](file:///d:/Company%20manager/src/world/GarageSystem.ts) — 5 garagens compráveis em La Albuera com pátio 3D, placa e veículos estacionados nas vagas.
- [src/world/buildings/](file:///d:/Company%20manager/src/world/buildings/shared.ts) (`shared.ts`, `houseAndMarketModels.ts`, `farmModels.ts`, `companyModels.ts`, `baseHqModel.ts`, re-exportados em [DetailedBuildingModels.ts](file:///d:/Company%20manager/src/world/DetailedBuildingModels.ts)) — Modelos 3D detalhados de Sede, empresas, supermercados, casas e fazendas.
- [src/world/DeliveryLocationsConfig.ts](file:///d:/Company%20manager/src/world/DeliveryLocationsConfig.ts) — Catálogo dos 49 pontos de entrega (8 casas, 36 empresas, 5 fazendas) + Sede.
- [src/world/SaveManager.ts](file:///d:/Company%20manager/src/world/SaveManager.ts) — Persistência em `localStorage` com 3 slots e migração automática do save legado.
- Demais sistemas: `CameraController.ts`, `LabelManager.ts`, `SkyDayNightSystem.ts`, `StreetLampSystem.ts`, `PedestrianSystem.ts`, `TrafficTester.ts`, `TownHousesBuilder.ts`, `LanduseBuilder.ts`, `RoadNetworkBuilder.ts`, `RoadPathfinder.ts`, `BuildingPlacement.ts`, `TerrainTextureFactory.ts`, `VehicleModelFactory.ts`, `TutorialManager.ts`.

### Tipos, Utilitários e Estilos
- [src/types/logistics.ts](file:///d:/Company%20manager/src/types/logistics.ts), [src/types/skills.ts](file:///d:/Company%20manager/src/types/skills.ts) & [src/types/map.ts](file:///d:/Company%20manager/src/types/map.ts) — Tipos e catálogos de veículos, implementos, Sede, garagens, árvore de habilidades (4 linhas + 27 licenças de cargas) e mapa OSM.
- [src/utils/vehicleSilhouette.ts](file:///d:/Company%20manager/src/utils/vehicleSilhouette.ts) — SVGs e formatadores puros de UI.
- [src/utils/musicPlayer.ts](file:///d:/Company%20manager/src/utils/musicPlayer.ts) — Controlador de trilha sonora em loop gapless via Web Audio API (`/audio/bg-music.mp3`), cortando silêncio inicial/final, volume padrão 10%, persistência em `localStorage` e desbloqueio no primeiro gesto.
- [src/utils/disposeThree.ts](file:///d:/Company%20manager/src/utils/disposeThree.ts) — Limpeza recursiva de memória GPU (`geometry`/`material`/`texture`) respeitando recursos compartilhados (`userData.shared`).
- [src/style.css](file:///d:/Company%20manager/src/style.css) — Importa os 9 módulos CSS em `src/styles/` (incluindo `hud-dock.css`, `garage-manager.css` e `skill-tree.css`).

---

## 2. Fluxo de Dados e Build
- **Fluxo**: `DOM/Eventos (src/ui/*)` → atualiza `AppState` e sistemas em `src/world/*` → `gameSession.saveCompanyProfile()` persiste no slot ativo → `gameLoop.ts` atualiza simulação, LOD, cena 3D e HUD.
- **Comandos**: `npm run dev` (porta `5173`), `npm run build` (`tsc --noEmit && vite build` com chunk separado `vendor-three`), `npm run build:exe` (empacota o `.exe` portátil Windows via [electron/main.cjs](file:///d:/Company%20manager/electron/main.cjs) + `electron-builder` em `release/`), `npm test` (`node scripts/test-buildings.ts` — valida posicionamento, A*, catálogos e progressão da Sede).
