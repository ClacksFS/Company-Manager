# La Albuera — Company Manager

Jogo 3D simplificado de perspectiva de cima (*company manager* de logística e distribuição de cargas) baseado na malha viária real de **La Albuera (Badajoz, Espanha)** extraída do OpenStreetMap.

## Como rodar localmente

Pré-requisito: [Node.js](https://nodejs.org/) (v18+).

```bash
npm install
npm run dev
```

Depois abra `http://127.0.0.1:5173/` no navegador.

## Controles

- **Arrastar botão esquerdo** ou **WASD / Setas**: mover o mapa
- **Scroll do mouse**: zoom focado no cursor
- **Botão do scroll (meio)** ou **Botão direito**: inclinar e rotacionar a câmera
- **R**: resetar a câmera

## Atualizar / expandir o mapa

```bash
npm run extract-map la-albuera
```

Dados viários: © OpenStreetMap contributors (ODbL).
