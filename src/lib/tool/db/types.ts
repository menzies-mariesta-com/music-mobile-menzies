export type FolderRow = {
	id: string;
	uri: string;
	bookmark: string | null;
	label: string;
	createdAt: string;
	updatedAt: string;
};

export type TrackRow = {
	id: string;
	folderId: string;
	uri: string;
	relativePath: string;
	fileName: string;
	title: string;
	albumId: string | null;
	albumName: string | null;
	artistName: string | null;
	albumArtist: string | null;
	genre: string | null;
	year: number | null;
	trackNo: number | null;
	discNo: number | null;
	duration: number | null;
	bitrate: number | null;
	sampleRate: number | null;
	format: string | null;
	fileSize: number | null;
	hash: string | null;
	replayGainTrack: number | null;
	replayGainAlbum: number | null;
	artworkKey: string | null;
	playCount: number;
	lastPlayedAt: string | null;
	rating: number;
	favorite: boolean;
	pinned: boolean;
	pinPath: string | null;
	createdAt: string;
	updatedAt: string;
};

export type ArtistRow = {
	id: string;
	name: string;
	sortName: string;
	artworkKey: string | null;
};

export type AlbumRow = {
	id: string;
	name: string;
	artistName: string | null;
	year: number | null;
	artworkKey: string | null;
};

export type PlaylistKind = 'manual' | 'smart';

export type PlaylistRow = {
	id: string;
	name: string;
	kind: PlaylistKind;
	parentId: string | null;
	description: string | null;
	artworkKey: string | null;
	createdAt: string;
	updatedAt: string;
};

export type SmartRuleField =
	| 'genre'
	| 'year'
	| 'rating'
	| 'playCount'
	| 'lastPlayed'
	| 'artist'
	| 'album'
	| 'favorite';

export type SmartRuleOp = 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'before' | 'after';

export type SmartPlaylistRule = {
	id: string;
	playlistId: string;
	field: SmartRuleField;
	op: SmartRuleOp;
	value: string;
};

export type PlaylistTrackRow = {
	playlistId: string;
	trackId: string;
	position: number;
};

export type LyricsRow = {
	trackId: string;
	plain: string | null;
	lrc: string | null;
	source: 'local' | 'fetched' | 'manual';
	updatedAt: string;
};

export type PlayHistoryRow = {
	id: string;
	trackId: string;
	playedAt: string;
	durationHeard: number | null;
};

export type ScrobbleRow = {
	id: string;
	trackId: string;
	provider: 'lastfm' | 'listenbrainz';
	payload: string;
	createdAt: string;
	attempts: number;
};

export type QueueSnapshot = {
	trackIds: string[];
	currentIndex: number;
	updatedAt: string;
};

export type AppSettings = {
	libraryFolderUri: string | null;
	libraryFolderBookmark: string | null;
	libraryFolderLabel: string | null;
	crossfadeMs: number;
	gapless: boolean;
	eqPreset: string;
	eqBands: number[];
	playbackRate: number;
	lastFmUser: string | null;
	lastFmSessionKey: string | null;
	listenBrainzToken: string | null;
	scrobbleEnabled: boolean;
	lyricsOnline: boolean;
	metadataOnline: boolean;
	castEnabled: boolean;
};

export const DEFAULT_SETTINGS: AppSettings = {
	libraryFolderUri: null,
	libraryFolderBookmark: null,
	libraryFolderLabel: null,
	crossfadeMs: 0,
	gapless: true,
	eqPreset: 'flat',
	eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
	playbackRate: 1,
	lastFmUser: null,
	lastFmSessionKey: null,
	listenBrainzToken: null,
	scrobbleEnabled: false,
	lyricsOnline: true,
	metadataOnline: true,
	castEnabled: true
};

export const AUDIO_EXTENSIONS = new Set([
	'mp3',
	'aac',
	'flac',
	'wav',
	'ogg',
	'm4a',
	'opus',
	'aiff',
	'aif',
	'wma'
]);
