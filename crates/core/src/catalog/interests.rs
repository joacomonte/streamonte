//! Búsqueda por subgéneros de IMDb ("interests", ids `in…`) con su API GraphQL pública (la de su sitio): Explorar con
//! un género elegido y los ejemplos de las tarjetas de géneros. Uso personal (la app es privada). La misma consulta
//! vive en la web: `web/src/lib/server/interests.ts`. No necesita la key de TMDB: IMDb da título (en el idioma pedido),
//! puntaje, póster y fecha.

use std::collections::{HashMap, HashSet};
use std::time::Duration;

use chrono::NaiveDate;
use serde::{Deserialize, Serialize};

use super::cinemeta::{BrowseSort, MetaPreview};
use super::http::Http;
use super::tmdb::Similar;
use super::MediaKind;
use crate::config::Lang;
use crate::Result;

const GQL: &str = "https://caching.graphql.imdb.com/";
/// Lo más que se pide de una búsqueda: Explorar del desktop muestra toda la lista de una vez.
const MAX: u32 = 250;

/// Filtros de Explorar con subgéneros (alcanza con uno de `interests`).
#[derive(Debug, Clone)]
pub struct InterestQuery {
    pub kind: MediaKind,
    pub sort: BrowseSort,
    pub from: NaiveDate,
    pub to: NaiveDate,
    pub min_votes: u32,
    /// ISO 639-1 del idioma original (alcanza con uno); vacío = cualquiera.
    pub languages: Vec<String>,
    pub interests: Vec<String>,
    pub titles: Lang,
}

/// Un ejemplo de la tarjeta de un subgénero: título como lo da IMDb y póster chico.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Example {
    pub title: String,
    pub poster: Option<String>,
}

#[derive(Deserialize)]
struct Gql {
    data: Option<HashMap<String, Option<Search>>>,
}
#[derive(Deserialize)]
struct Search {
    edges: Vec<Edge>,
}
#[derive(Deserialize)]
struct Edge {
    node: Node,
}
#[derive(Deserialize)]
struct Node {
    title: Title,
}
#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
struct Title {
    id: String,
    title_text: Option<Text>,
    release_year: Option<Year>,
    release_date: Option<Date>,
    ratings_summary: Option<Ratings>,
    primary_image: Option<Image>,
    title_genres: Option<Genres>,
    meter_ranking: Option<Meter>,
}
/// Puesto en el ranking de popularidad de IMDb (1 = el más popular).
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Meter {
    current_rank: Option<u32>,
}
#[derive(Deserialize)]
struct Text {
    text: String,
}
#[derive(Deserialize)]
struct Year {
    year: Option<i32>,
}
#[derive(Deserialize)]
struct Date {
    year: Option<i32>,
    month: Option<u32>,
    day: Option<u32>,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Ratings {
    aggregate_rating: Option<f32>,
}
#[derive(Deserialize)]
struct Image {
    url: String,
}
#[derive(Deserialize)]
struct Genres {
    genres: Vec<GenreRef>,
}
#[derive(Deserialize)]
struct GenreRef {
    genre: Text,
}

const fn types(kind: MediaKind) -> &'static str {
    match kind {
        MediaKind::Movie => r#"["movie"]"#,
        MediaKind::Series => r#"["tvSeries","tvMiniSeries"]"#,
    }
}

/// Póster de IMDb achicado (el original pesa varios MB).
fn small_poster(url: &str, width: u32) -> String {
    match url.find("._V1_") {
        Some(i) if url.ends_with(".jpg") => format!("{}._V1_QL75_UX{width}_.jpg", &url[..i]),
        _ => url.to_string(),
    }
}

/// Id de subgénero de IMDb (`in` + 7 dígitos).
pub fn is_id(id: &str) -> bool {
    id.len() == 9 && id.starts_with("in") && id[2..].bytes().all(|b| b.is_ascii_digit())
}

/// Lista de ids para GraphQL (`["in0000001"]`): solo ids válidos, nunca texto libre.
fn id_list(ids: &[String]) -> String {
    let ok: Vec<String> = ids
        .iter()
        .filter(|id| is_id(id))
        .map(|id| format!("\"{id}\""))
        .collect();
    format!("[{}]", ok.join(","))
}

/// Terror: "Todos" y sus subgéneros (`packages/ui/src/catalog/subgenres.ts`). Con solo estos elegidos no entran las comedias.
const HORROR: [&str; 11] = [
    "in0000112",
    "in0000114",
    "in0000117",
    "in0000109",
    "in0000110",
    "in0000115",
    "in0000113",
    "in0000122",
    "in0000111",
    "in0000119",
    "in0000121",
];

fn constraints(q: &InterestQuery) -> String {
    let mut c = vec![
        format!(
            "interestConstraint: {{ anyInterestIds: {} }}",
            id_list(&q.interests)
        ),
        format!(
            "titleTypeConstraint: {{ anyTitleTypeIds: {} }}",
            types(q.kind)
        ),
        format!(
            "releaseDateConstraint: {{ releaseDateRange: {{ start: \"{}\", end: \"{}\" }} }}",
            q.from, q.to
        ),
    ];
    if !q.interests.is_empty() && q.interests.iter().all(|i| HORROR.contains(&i.as_str())) {
        c.push(r#"genreConstraint: { excludeGenreIds: ["Comedy"] }"#.into());
    }
    if q.min_votes > 0 {
        c.push(format!(
            "userRatingsConstraint: {{ ratingsCountRange: {{ min: {} }} }}",
            q.min_votes
        ));
    }
    let langs: Vec<String> = q
        .languages
        .iter()
        .filter(|l| l.len() == 2 && l.bytes().all(|b| b.is_ascii_lowercase()))
        .map(|l| format!("\"{l}\""))
        .collect();
    if !langs.is_empty() {
        c.push(format!(
            "languageConstraint: {{ anyPrimaryLanguages: [{}] }}",
            langs.join(",")
        ));
    }
    c.join(", ")
}

async fn query(http: &Http, q: String, lang: &str, timeout: Duration) -> Result<Gql> {
    let headers = [
        // Sin este header IMDb responde 403.
        ("x-imdb-client-name", "imdb-web-next"),
        ("x-imdb-user-language", lang),
    ];
    http.post_json(GQL, &headers, &serde_json::json!({ "query": q }), timeout)
        .await
        .map_err(|e| super::fetch_error("buscar en IMDb", &e))
}

fn preview(t: Title, kind: MediaKind) -> MetaPreview {
    let released = t
        .release_date
        .as_ref()
        .and_then(|d| NaiveDate::from_ymd_opt(d.year?, d.month?, d.day?).map(|d| d.to_string()));
    let year = t
        .release_year
        .and_then(|y| y.year)
        .or(t.release_date.and_then(|d| d.year));
    let documentary = t
        .title_genres
        .is_some_and(|g| g.genres.iter().any(|g| g.genre.text == "Documentary"));
    MetaPreview {
        id: t.id,
        kind,
        name: t.title_text.map(|x| x.text).unwrap_or_default(),
        year: year.map(|y| y.to_string()),
        imdb_rating: t
            .ratings_summary
            .and_then(|r| r.aggregate_rating)
            .map(super::top::rating_label),
        documentary,
        poster: t.primary_image.map(|i| small_poster(&i.url, 342)),
        released: if kind == MediaKind::Movie {
            released
        } else {
            None
        },
        popularity: None,
    }
}

/// Toda la lista (hasta 250), ya ordenada: por puntaje de IMDb o por popularidad.
pub async fn list(http: &Http, q: &InterestQuery, timeout: Duration) -> Result<Vec<MetaPreview>> {
    let sort = match q.sort {
        BrowseSort::Popular => "sortBy: POPULARITY, sortOrder: ASC",
        _ => "sortBy: USER_RATING, sortOrder: DESC",
    };
    let gql = format!(
        "{{ s: advancedTitleSearch(first: {MAX}, constraints: {{ {} }}, sort: {{ {sort} }}) {{ edges {{ node {{ title {{ id titleText {{ text }} releaseYear {{ year }} releaseDate {{ year month day }} ratingsSummary {{ aggregateRating }} primaryImage {{ url }} titleGenres {{ genres {{ genre {{ text }} }} }} }} }} }} }} }}",
        constraints(q)
    );
    let j = query(http, gql, q.titles.tmdb(), timeout).await?;
    let edges = j
        .data
        .and_then(|mut d| d.remove("s").flatten())
        .map(|s| s.edges)
        .unwrap_or_default();
    Ok(edges
        .into_iter()
        .map(|e| preview(e.node.title, q.kind))
        .collect())
}

/// "Similares" de la ficha (2026-12-01): títulos que comparten subgéneros con el de la ficha, no historia (eso eran las
/// recomendaciones de TMDB, que quedan de respaldo). Se buscan los subgéneros que muestra la ficha (hasta 3).
pub const SIMILAR_INTERESTS: usize = 3;
/// Cuántos se muestran (el carrusel de la ficha).
pub const SIMILAR_MAX: usize = 12;

/// Votos mínimos de "Similares": el orden es por popularidad del momento, que sube estrenos y anuncios con pocos votos
/// (rarezas). La mitad de lo que piden los ejemplos de las tarjetas de géneros (50k/20k, solo muy conocidos): deja
/// entrar clásicos chicos y de culto sin colar lo que casi nadie vio. Las series juntan menos votos.
const fn similar_votes(kind: MediaKind) -> u32 {
    match kind {
        MediaKind::Movie => 25_000,
        MediaKind::Series => 10_000,
    }
}

/// Un resultado de una búsqueda de "Similares": id y puesto de popularidad en IMDb (menor = más popular).
#[derive(Debug, Clone, Deserialize)]
pub struct Ranked {
    pub id: String,
    pub rank: Option<u32>,
}

/// Une las búsquedas (una por subgénero), saca el propio título y ordena: más subgéneros compartidos primero y, entre
/// los que comparten los mismos, el más popular (sin puesto, al final; empate, el orden en que aparecieron). Vector
/// compartido con la web: `/packages/golden/similar_subgenres.json`.
pub fn rank_similar(lists: &[Vec<Ranked>], exclude: &str, max: usize) -> Vec<(String, usize)> {
    let mut order: Vec<(String, usize, Option<u32>)> = Vec::new();
    let mut at: HashMap<String, usize> = HashMap::new();
    for list in lists {
        let mut seen = HashSet::new();
        for r in list {
            if r.id == exclude || !seen.insert(r.id.as_str()) {
                continue;
            }
            match at.get(&r.id) {
                Some(&i) => {
                    let x = &mut order[i];
                    x.1 += 1;
                    x.2 = match (x.2, r.rank) {
                        (Some(a), Some(b)) => Some(a.min(b)),
                        (a, b) => a.or(b),
                    };
                }
                None => {
                    at.insert(r.id.clone(), order.len());
                    order.push((r.id.clone(), 1, r.rank));
                }
            }
        }
    }
    order.sort_by(|a, b| {
        b.1.cmp(&a.1)
            .then(a.2.unwrap_or(u32::MAX).cmp(&b.2.unwrap_or(u32::MAX)))
    });
    order
        .into_iter()
        .take(max)
        .map(|(id, n, _)| (id, n))
        .collect()
}

/// "Similares" por subgéneros: una búsqueda por subgénero (la de Explorar, por popularidad, de 1900 a hoy, mismo tipo),
/// todas en un solo pedido (un alias por id), unidas con [`rank_similar`]. Puntaje de IMDb en `rating`.
pub async fn similar(
    http: &Http,
    kind: MediaKind,
    interests: &[String],
    exclude: &str,
    titles: Lang,
    timeout: Duration,
) -> Result<Vec<Similar>> {
    let ids: Vec<&String> = interests
        .iter()
        .filter(|i| is_id(i))
        .take(SIMILAR_INTERESTS)
        .collect();
    if ids.is_empty() {
        return Ok(Vec::new());
    }
    let today = chrono::Local::now().date_naive();
    let parts: Vec<String> = ids
        .iter()
        .enumerate()
        .map(|(i, id)| {
            let q = InterestQuery {
                kind,
                sort: BrowseSort::Popular,
                from: NaiveDate::from_ymd_opt(1900, 1, 1).unwrap_or(today),
                to: today,
                min_votes: similar_votes(kind),
                languages: Vec::new(),
                interests: vec![(*id).clone()],
                titles,
            };
            format!(
                "a{i}: advancedTitleSearch(first: {MAX}, constraints: {{ {} }}, sort: {{ sortBy: POPULARITY, sortOrder: ASC }}) {{ edges {{ node {{ title {{ id titleText {{ text }} releaseYear {{ year }} ratingsSummary {{ aggregateRating }} primaryImage {{ url }} meterRanking {{ currentRank }} }} }} }} }}",
                constraints(&q)
            )
        })
        .collect();
    let mut data = query(
        http,
        format!("{{ {} }}", parts.join(" ")),
        titles.tmdb(),
        timeout,
    )
    .await?
    .data
    .unwrap_or_default();
    let mut found: HashMap<String, Title> = HashMap::new();
    let lists: Vec<Vec<Ranked>> = (0..ids.len())
        .map(|i| {
            let edges = data
                .remove(&format!("a{i}"))
                .flatten()
                .map(|s| s.edges)
                .unwrap_or_default();
            edges
                .into_iter()
                .map(|e| {
                    let t = e.node.title;
                    let r = Ranked {
                        id: t.id.clone(),
                        rank: t.meter_ranking.as_ref().and_then(|m| m.current_rank),
                    };
                    found.entry(t.id.clone()).or_insert(t);
                    r
                })
                .collect()
        })
        .collect();
    Ok(rank_similar(&lists, exclude, SIMILAR_MAX)
        .into_iter()
        .filter_map(|(id, _)| {
            let t = found.remove(&id)?;
            Some(Similar {
                id,
                name: t.title_text?.text,
                year: t.release_year.and_then(|y| y.year).map(|y| y.to_string()),
                poster: t.primary_image.map(|i| small_poster(&i.url, 342)),
                rating: t
                    .ratings_summary
                    .and_then(|r| r.aggregate_rating)
                    .filter(|r| *r > 0.0),
                tmdb_rating: None,
            })
        })
        .collect())
}

/// Ejemplos populares de cada subgénero, en un solo pedido (un alias por id). Títulos como los da IMDb (en inglés).
pub async fn examples(
    http: &Http,
    kind: MediaKind,
    ids: &[String],
    timeout: Duration,
) -> Result<HashMap<String, Vec<Example>>> {
    let votes = match kind {
        MediaKind::Movie => 50_000,
        MediaKind::Series => 20_000,
    };
    let ids: Vec<&String> = ids.iter().take(12).collect();
    let parts: Vec<String> = ids
        .iter()
        .enumerate()
        .map(|(i, id)| {
            format!(
                "a{i}: advancedTitleSearch(first: 8, constraints: {{ interestConstraint: {{ allInterestIds: {} }}, titleTypeConstraint: {{ anyTitleTypeIds: {} }}, userRatingsConstraint: {{ ratingsCountRange: {{ min: {votes} }} }} }}, sort: {{ sortBy: POPULARITY, sortOrder: ASC }}) {{ edges {{ node {{ title {{ id titleText {{ text }} primaryImage {{ url }} }} }} }} }}",
                id_list(&[(*id).clone()]),
                types(kind)
            )
        })
        .collect();
    let mut data = query(http, format!("{{ {} }}", parts.join(" ")), "en-US", timeout)
        .await?
        .data
        .unwrap_or_default();
    Ok(ids
        .into_iter()
        .enumerate()
        .map(|(i, id)| {
            let edges = data
                .remove(&format!("a{i}"))
                .flatten()
                .map(|s| s.edges)
                .unwrap_or_default();
            let list = edges
                .into_iter()
                .map(|e| Example {
                    title: e.node.title.title_text.map(|x| x.text).unwrap_or_default(),
                    poster: e
                        .node
                        .title
                        .primary_image
                        .map(|i| small_poster(&i.url, 220)),
                })
                .collect();
            (id.clone(), list)
        })
        .collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ids_invalidos_no_entran_en_la_consulta() {
        let ids = vec!["in0000114".into(), "in1\"}".into(), "tt0000001".into()];
        assert_eq!(id_list(&ids), r#"["in0000114"]"#);
    }

    #[test]
    fn poster_chico() {
        assert_eq!(
            small_poster("https://m.media-amazon.com/images/M/abc@._V1_.jpg", 342),
            "https://m.media-amazon.com/images/M/abc@._V1_QL75_UX342_.jpg"
        );
    }

    // Vector compartido con la web (`/packages/golden/interests.json`): sin espacios ni comas (GraphQL los ignora).
    #[test]
    fn golden_constraints() {
        let cases: Vec<serde_json::Value> =
            serde_json::from_str(include_str!("../../../../packages/golden/interests.json"))
                .unwrap();
        for case in cases {
            let i = &case["in"];
            let strings = |k: &str| -> Vec<String> {
                i[k].as_array()
                    .unwrap()
                    .iter()
                    .map(|v| v.as_str().unwrap().to_string())
                    .collect()
            };
            let date =
                |k: &str| NaiveDate::parse_from_str(i[k].as_str().unwrap(), "%Y-%m-%d").unwrap();
            let q = InterestQuery {
                kind: if i["kind"] == "tv" {
                    MediaKind::Series
                } else {
                    MediaKind::Movie
                },
                sort: BrowseSort::Popular,
                from: date("from"),
                to: date("to"),
                min_votes: i["votes"].as_u64().unwrap() as u32,
                languages: strings("langs"),
                interests: strings("interests"),
                titles: Lang::Es,
            };
            let out: String = constraints(&q)
                .chars()
                .filter(|c| !c.is_whitespace() && *c != ',')
                .collect();
            assert_eq!(serde_json::json!(out), case["out"], "{case}");
        }
    }

    #[test]
    fn golden_similar_subgenres() {
        let cases: Vec<serde_json::Value> = serde_json::from_str(include_str!(
            "../../../../packages/golden/similar_subgenres.json"
        ))
        .unwrap();
        for case in cases {
            let i = &case["in"];
            let lists: Vec<Vec<Ranked>> = serde_json::from_value(i["lists"].clone()).unwrap();
            let out: Vec<serde_json::Value> = rank_similar(
                &lists,
                i["exclude"].as_str().unwrap(),
                i["max"].as_u64().unwrap() as usize,
            )
            .into_iter()
            .map(|(id, shared)| serde_json::json!({ "id": id, "shared": shared }))
            .collect();
            assert_eq!(serde_json::json!(out), case["out"], "{case}");
        }
    }

    #[test]
    fn golden_small_poster() {
        let cases: Vec<serde_json::Value> = serde_json::from_str(include_str!(
            "../../../../packages/golden/small_poster.json"
        ))
        .unwrap();
        for case in cases {
            let out = small_poster(case["in"].as_str().unwrap(), 342);
            assert_eq!(serde_json::json!(out), case["out"], "{case}");
        }
    }
}
