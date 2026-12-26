/**
 * Só as partes do Phaser que o jogo usa. Quem monta é `tools/motor.ts`, e o resto do código continua escrevendo
 * `import Phaser from 'phaser'`, com os tipos do pacote inteiro. Peça nova do Phaser usada em `src/render` entra aqui.
 */

// Estes se registram sozinhos na cena quando são carregados.
require('phaser/src/events/EventEmitter');
require('phaser/src/gameobjects/DisplayList');
require('phaser/src/gameobjects/UpdateList');
require('phaser/src/gameobjects/graphics/GraphicsFactory');
require('phaser/src/gameobjects/image/ImageFactory');
require('phaser/src/gameobjects/shader/ShaderFactory');
require('phaser/src/cameras/2d/CameraManager');
require('phaser/src/scene/ScenePlugin');

module.exports = {
  WEBGL: require('phaser/src/const').WEBGL,
  Core: { TimeStep: require('phaser/src/core/TimeStep') },
  Game: require('phaser/src/core/Game'),
  Scene: require('phaser/src/scene/Scene'),
  Scale: { NONE: require('phaser/src/scale/const/SCALE_MODE_CONST').NONE },
  Textures: { FilterMode: require('phaser/src/textures/const'), WrapMode: require('phaser/src/textures/const-wrap') },
  TintModes: require('phaser/src/renderer/TintModes'),
};
