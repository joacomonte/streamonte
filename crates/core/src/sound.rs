//! Modos de sonido de mpv (2026-12-21; reemplazan al ecualizador): en las películas las voces quedaban normales y las
//! explosiones mucho más fuertes, y eso lo corrige un compresor, no un ecualizador.
//!
//! Única fuente de los filtros: `player.rs` los pone al abrir y se los pasa al script de teclas (`player_sound.lua`), que
//! solo cambia uno por otro. Cada cadena sirve para cualquier cantidad de canales, así que no hay que esperar a conocerlos:
//! mpv arranca ya con el filtro puesto y sin el script (disco lleno) el modo rige igual.
//!
//! Por qué `acompressor` y no `dynaudnorm`: `dynaudnorm` empareja subiendo lo bajo (medido: +13 dB al susurro y al ruido de
//! fondo) y mira varios segundos adelante; `acompressor` solo baja lo que pasa del umbral, sin demora.

use serde::{Deserialize, Serialize};

/// Cómo se escucha (paso "Sonido" de Reproducir, menú Audio y Alt+←/→ en mpv).
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "kebab-case")]
pub enum SoundMode {
    /// "Volumen parejo": voces claras y explosiones más bajas; estéreo.
    #[default]
    Even,
    /// "Explosiones fuertes": la dinámica del cine; estéreo.
    Cinema,
    /// "Tengo home theater": conserva 5.1/7.1 y sube el canal central.
    Theater,
}

/// Mezcla a estéreo: peso de cada canal respecto de los frontales (1.0). Con fuente estéreo no cambia nada.
struct Downmix {
    center: f64,
    surround: f64,
    /// Graves (LFE); swresample lo multiplica además por 0,707.
    lfe: f64,
    /// Si los pesos de un lado suman más que esto, se baja todo en proporción (lugar para no saturar).
    max_sum: f64,
}

/// Realce de voces (`equalizer` de lavfi, ancho en Q).
struct Band {
    freq_hz: f64,
    width_q: f64,
    gain_db: f64,
}

struct Compressor {
    threshold_db: f64,
    ratio: f64,
    attack_ms: f64,
    release_ms: f64,
    knee: f64,
    /// Lo que se sube todo después de comprimir.
    makeup_db: f64,
}

// ---------- Valores para ajustar escuchando ----------
const EVEN_DOWNMIX: Downmix = Downmix {
    center: 1.25,
    surround: 0.7,
    lfe: 0.0,
    max_sum: 2.0,
};
const EVEN_VOICE: &[Band] = &[
    Band {
        freq_hz: 1500.0,
        width_q: 1.0,
        gain_db: 1.0,
    },
    Band {
        freq_hz: 3000.0,
        width_q: 1.0,
        gain_db: 2.0,
    },
];
/// Explosiones todavía fuertes: bajar `threshold_db` o subir `ratio`. Voces bajas: subir `makeup_db`.
const EVEN_COMPRESSOR: Compressor = Compressor {
    threshold_db: -24.0,
    ratio: 4.0,
    attack_ms: 5.0,
    release_ms: 250.0,
    knee: 4.0,
    makeup_db: 3.0,
};
const CINEMA_DOWNMIX: Downmix = Downmix {
    center: 1.0,
    surround: 0.7,
    lfe: 0.5,
    max_sum: 2.2,
};
const CINEMA_VOICE: &[Band] = &[Band {
    freq_hz: 3000.0,
    width_q: 1.0,
    gain_db: 1.0,
}];
/// Tope de los picos en `Even` y `Cinema`.
const LIMIT_DB: f64 = -1.0;
/// Canal central de `Theater` (1.41 ≈ +3 dB).
const THEATER_CENTER_GAIN: f64 = 1.41;
// ------------------------------------------------------

/// Salida que se le pide a mpv en `Theater`, si el equipo la acepta. Lista explícita y no `auto`: por HDMI el sistema
/// anuncia layouts que el receptor no siempre soporta.
pub const THEATER_CHANNELS: &str = "7.1,5.1,stereo";

impl Downmix {
    /// `osf=fltp`: sin fijarlo, ffmpeg puede negociar enteros y recortar los picos antes del limitador.
    fn lavfi(&self) -> String {
        format!(
            "aresample=ochl=stereo:osf=fltp:clev={}:slev={}:lfe_mix_level={}:rematrix_maxval={}",
            self.center, self.surround, self.lfe, self.max_sum
        )
    }
}

impl Band {
    fn lavfi(&self) -> String {
        format!(
            "equalizer=f={}:t=q:w={}:g={}",
            self.freq_hz, self.width_q, self.gain_db
        )
    }
}

impl Compressor {
    fn lavfi(&self) -> String {
        format!(
            "acompressor=threshold={}dB:ratio={}:attack={}:release={}:knee={}:makeup={}dB",
            self.threshold_db,
            self.ratio,
            self.attack_ms,
            self.release_ms,
            self.knee,
            self.makeup_db
        )
    }
}

fn stereo_chain(downmix: &Downmix, voice: &[Band], compressor: Option<&Compressor>) -> String {
    let mut parts = vec![downmix.lavfi()];
    parts.extend(voice.iter().map(Band::lavfi));
    parts.extend(compressor.map(Compressor::lavfi));
    // `level=0`: sin él, `alimiter` sube todo hasta el tope.
    parts.push(format!("alimiter=limit={LIMIT_DB}dB:level=0"));
    parts.join(",")
}

impl SoundMode {
    pub const ALL: [Self; 3] = [Self::Even, Self::Cinema, Self::Theater];

    /// El mismo nombre que en `config.json` y en la UI.
    pub fn id(self) -> &'static str {
        match self {
            Self::Even => "even",
            Self::Cinema => "cinema",
            Self::Theater => "theater",
        }
    }

    /// Cadena de lavfi del modo.
    pub fn lavfi(self) -> String {
        match self {
            Self::Even => stereo_chain(&EVEN_DOWNMIX, EVEN_VOICE, Some(&EVEN_COMPRESSOR)),
            Self::Cinema => stereo_chain(&CINEMA_DOWNMIX, CINEMA_VOICE, None),
            // Desde 5 canales el central es el tercero (`ch` 2: FL FR FC…); con menos multiplica por 1 (no cambia nada).
            Self::Theater => format!(
                "aeval=exprs='val(ch)*if(eq(ch,2)*gte(nb_in_channels,5),{THEATER_CENTER_GAIN},1)':c=same"
            ),
        }
    }
}
