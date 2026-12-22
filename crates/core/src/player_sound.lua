-- Modos de sonido en vivo de Streamonte (lo escribe la app en disco y lo pasa con --script).
-- Los filtros de cada modo y el inicial vienen de Rust por --script-opts (player.rs, sound.rs); mpv ya arranca
-- con el filtro "@sound" puesto y acá solo se cambia por el de otro modo.
--   Alt+Left / Right   modo anterior / siguiente; también e / E
-- Alt (Option en Mac) y no Ctrl: en macOS Ctrl+flechas son de Mission Control y no llegan a mpv.
-- Pisa el Alt+izquierda/derecha de mpv (mover la imagen).
-- Con streamonte-sound-tip=yes (las primeras reproducciones, lo decide Rust) avisa las teclas al
-- cargar el video.

local ORDER = { 'even', 'cinema', 'theater' }
-- Mismos nombres y notas que la app (ui/src/sound.svelte.ts).
local NAMES = { even = 'Volumen parejo', cinema = 'Explosiones fuertes', theater = 'Tengo home theater' }
local NOTES = {
  even = 'Voces claras, explosiones más bajas',
  cinema = 'Con todo el impacto del cine',
  theater = 'Con parlante central para las voces',
}
-- En Mac la tecla se llama Option.
local MOD = mp.get_property('platform') == 'darwin' and 'Option' or 'Alt'

local mode = mp.get_opt('streamonte-sound-start') or 'even'

local function apply()
  if mode == 'theater' then
    -- Los otros modos salen en estéreo: recién acá hace falta pedir 5.1/7.1 (al volver no molesta).
    local channels = mp.get_opt('streamonte-sound-channels')
    if channels and mp.get_property('audio-channels') ~= channels then mp.set_property('audio-channels', channels) end
  end
  -- Mismo label: mpv reemplaza el filtro en un solo paso.
  mp.command_native({ 'af', 'add', '@sound:lavfi=[' .. mp.get_opt('streamonte-sound-' .. mode) .. ']' })
  mp.osd_message('Sonido: ' .. NAMES[mode] .. ' — ' .. NOTES[mode], 3)
end

local function cycle(dir)
  local at = 1
  for i, name in ipairs(ORDER) do
    if name == mode then at = i end
  end
  mode = ORDER[(at - 1 + dir) % #ORDER + 1]
  apply()
end

mp.add_key_binding('Alt+RIGHT', 'sound-next', function() cycle(1) end)
mp.add_key_binding('Alt+LEFT', 'sound-prev', function() cycle(-1) end)
mp.add_key_binding('e', 'sound-next-e', function() cycle(1) end)
mp.add_key_binding('E', 'sound-prev-e', function() cycle(-1) end)

if mp.get_opt('streamonte-sound-tip') == 'yes' then
  local shown = false
  mp.register_event('file-loaded', function()
    if shown then return end
    shown = true
    mp.osd_message('Sonido: ' .. NAMES[mode] .. ' (' .. MOD .. '+←/→ para cambiarlo)', 4)
  end)
end
