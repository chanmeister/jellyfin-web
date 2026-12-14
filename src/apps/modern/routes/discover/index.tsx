import Block from '@mui/icons-material/Block';
import CloseIcon from '@mui/icons-material/Close';
import Download from '@mui/icons-material/Download';
import DoneAll from '@mui/icons-material/DoneAll';
import OpenInNew from '@mui/icons-material/OpenInNew';
import PhoneAndroid from '@mui/icons-material/PhoneAndroid';
import PlayArrow from '@mui/icons-material/PlayArrow';
import Refresh from '@mui/icons-material/Refresh';
import Star from '@mui/icons-material/Star';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { type FC, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

import Page from 'components/Page';
import { useApi } from 'hooks/useApi';

interface DiscoverItem {
    TmdbId: number;
    Type: 'Movie' | 'Series';
    Name: string;
    Year?: number | null;
    Overview?: string | null;
    PosterUrl?: string | null;
    BackdropUrl?: string | null;
    CommunityRating?: number | null;
    BecauseOf: string[];
    DownloadUrl?: string | null;
    TmdbUrl?: string | null;
}

interface DiscoverTrailer {
    Name: string;
    YouTubeKey: string;
    Url: string;
    EmbedUrl: string;
}

interface DiscoverResult {
    ForYou: DiscoverItem[];
    TrendingMovies: DiscoverItem[];
    TrendingShows: DiscoverItem[];
    Generated: string;
    CanSendToPhone: boolean;
}

type HideReason = 'Watched' | 'NotInterested';
type RowKey = 'ForYou' | 'TrendingMovies' | 'TrendingShows';
const ROW_KEYS: RowKey[] = [ 'ForYou', 'TrendingMovies', 'TrendingShows' ];

interface HiddenEntry {
    item: DiscoverItem;
    reason: HideReason;
    places: { row: RowKey, index: number }[];
}

const POSTER_WIDTH = 160;
const SCROLL_PX_PER_SECOND = 40;

/**
 * One line of text the width of the card. When it doesn't fit, it slides sideways (and back)
 * while the card is hovered or has keyboard focus, instead of making the card wider.
 */
const ScrollingTitle: FC<{ text: string }> = ({ text }) => {
    const outer = useRef<HTMLDivElement>(null);
    const inner = useRef<HTMLSpanElement>(null);
    const [ overflow, setOverflow ] = useState(0);

    useLayoutEffect(() => {
        const measure = () => {
            if (outer.current && inner.current) {
                setOverflow(Math.max(0, Math.ceil(inner.current.scrollWidth - outer.current.clientWidth)));
            }
        };
        measure();
        // The card has a fixed width, so only a web font arriving late can change the fit
        const later = window.setTimeout(measure, 1000);
        return () => window.clearTimeout(later);
    }, [ text ]);

    // Pause at each end for about a third of the trip
    const seconds = Math.max(2, (overflow / SCROLL_PX_PER_SECOND) * 1.6);

    return (
        <Typography
            ref={outer}
            variant='body2'
            component='div'
            title={text}
            sx={{
                mt: 0.75,
                overflow: 'hidden',
                whiteSpace: 'nowrap',
                textOverflow: overflow ? 'clip' : 'ellipsis',
                ...(overflow > 0 && {
                    // Fade the cut-off edge so it reads as "more to see"
                    maskImage: 'linear-gradient(to right, #000 85%, transparent)',
                    '.discoverCard:hover &, .discoverCard:focus-visible &': { maskImage: 'none' }
                })
            }}
        >
            <Box
                component='span'
                ref={inner}
                sx={{
                    display: 'inline-block',
                    '@keyframes discoverTitleScroll': {
                        '0%, 20%': { transform: 'translateX(0)' },
                        '80%, 100%': { transform: 'translateX(var(--discover-title-shift))' }
                    },
                    ...(overflow > 0 && {
                        '--discover-title-shift': `-${overflow}px`,
                        '.discoverCard:hover &, .discoverCard:focus-visible &': {
                            animation: `discoverTitleScroll ${seconds}s ease-in-out infinite alternate`
                        },
                        '@media (prefers-reduced-motion: reduce)': {
                            '.discoverCard:hover &, .discoverCard:focus-visible &': { animation: 'none' }
                        }
                    })
                }}
            >
                {text}
            </Box>
        </Typography>
    );
};

const PosterCard: FC<{ item: DiscoverItem, onOpen: (item: DiscoverItem) => void }> = ({ item, onOpen }) => {
    const onClick = useCallback(() => onOpen(item), [ item, onOpen ]);

    return (<ButtonBase
        onClick={onClick}
        className='discoverCard'
        sx={{
            flex: `0 0 ${POSTER_WIDTH}px`,
            width: POSTER_WIDTH,
            minWidth: 0,
            display: 'block',
            textAlign: 'left',
            borderRadius: 1,
            '&:hover img, &:focus-visible img': { outline: '3px solid', outlineColor: 'primary.main' }
        }}
    >
        <Box
            component='img'
            src={item.PosterUrl ?? undefined}
            alt=''
            loading='lazy'
            sx={{ width: POSTER_WIDTH, aspectRatio: '2 / 3', objectFit: 'cover', borderRadius: 1, display: 'block', bgcolor: 'action.hover' }}
        />
        <ScrollingTitle text={item.Name} />
        <Typography variant='caption' color='text.secondary' component='div' noWrap>
            {[ item.Year, item.Type === 'Series' ? 'Show' : 'Movie' ].filter(Boolean).join(' · ')}
        </Typography>
    </ButtonBase>);
};

const Row: FC<{ title: string, subtitle?: string, items: DiscoverItem[], onOpen: (item: DiscoverItem) => void }> = ({ title, subtitle, items, onOpen }) => {
    if (!items.length) return null;

    return (
        <Box sx={{ mb: 4 }}>
            <Typography variant='h5' component='h2'>{title}</Typography>
            {subtitle && <Typography variant='body2' color='text.secondary'>{subtitle}</Typography>}
            <Stack direction='row' spacing={2} sx={{ overflowX: 'auto', pt: 1.5, pb: 1.5 }}>
                {items.map(item => <PosterCard key={`${item.Type}-${item.TmdbId}`} item={item} onOpen={onOpen} />)}
            </Stack>
        </Box>
    );
};

const DetailsDialog: FC<{
    item: DiscoverItem | null,
    canSendToPhone: boolean,
    onClose: () => void,
    onHide: (item: DiscoverItem, reason: HideReason) => void
}> = ({ item, canSendToPhone, onClose, onHide }) => {
    const { api, user } = useApi();
    const [ sendState, setSendState ] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');

    // Only offer the button when TMDb has a trailer to stream
    const { data: trailer } = useQuery({
        queryKey: [ 'DiscoverTrailer', item?.Type, item?.TmdbId ],
        queryFn: async () => {
            try {
                const response = await api!.axiosInstance.get<DiscoverTrailer>(
                    `${api!.basePath}/Discover/Trailer`,
                    {
                        params: { type: item!.Type, tmdbId: item!.TmdbId },
                        headers: { Authorization: api!.authorizationHeader }
                    });
                return response.data;
            } catch {
                return null;
            }
        },
        enabled: !!api && !!item,
        staleTime: 60 * 60 * 1000
    });

    const close = useCallback(() => {
        setSendState('idle');
        onClose();
    }, [ onClose ]);

    const sendToPhone = useCallback(async () => {
        if (!api || !item) return;
        setSendState('sending');
        try {
            await api.axiosInstance.post(
                `${api.basePath}/Discover/SendToPhone`,
                null,
                {
                    params: { type: item.Type, tmdbId: item.TmdbId, userId: user?.Id },
                    headers: { Authorization: api.authorizationHeader }
                });
            setSendState('sent');
        } catch {
            setSendState('failed');
        }
    }, [ api, item, user ]);

    const hideWatched = useCallback(() => {
        if (item) onHide(item, 'Watched');
        setSendState('idle');
    }, [ item, onHide ]);

    const hideNotInterested = useCallback(() => {
        if (item) onHide(item, 'NotInterested');
        setSendState('idle');
    }, [ item, onHide ]);

    if (!item) return null;

    return (
        <Dialog open onClose={close} maxWidth='md' fullWidth>
            <IconButton
                onClick={close}
                aria-label='Close'
                sx={{ position: 'absolute', top: 8, right: 8, zIndex: 1, color: 'common.white', bgcolor: 'rgba(0, 0, 0, 0.5)', '&:hover': { bgcolor: 'rgba(0, 0, 0, 0.7)' } }}
            >
                <CloseIcon />
            </IconButton>

            {item.BackdropUrl && (
                <Box component='img' src={item.BackdropUrl} alt='' sx={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', display: 'block' }} />
            )}

            <DialogContent sx={{ pt: 2.5 }}>
                <Typography variant='h4' component='h2'>{item.Name}</Typography>
                <Stack direction='row' spacing={1} alignItems='center' sx={{ mt: 1 }}>
                    <Chip size='small' label={item.Type === 'Series' ? 'TV show' : 'Movie'} />
                    {item.Year && <Chip size='small' label={item.Year} />}
                    {!!item.CommunityRating && <Chip size='small' icon={<Star />} label={item.CommunityRating.toFixed(1)} />}
                </Stack>

                {/* The things to do with it, most important first */}
                <Stack direction='row' spacing={1.5} useFlexGap flexWrap='wrap' sx={{ mt: 2.5, mb: 2.5 }}>
                    {item.DownloadUrl && (
                        <Button variant='contained' startIcon={<Download />} href={item.DownloadUrl} target='_blank' rel='noopener noreferrer'>
                            Download
                        </Button>
                    )}
                    {trailer && (
                        // Opens on YouTube: its embedded player refuses to play inside Jellyfin's page
                        <Button variant='outlined' color='inherit' startIcon={<PlayArrow />} href={trailer.Url} target='_blank' rel='noopener noreferrer'>
                            Watch trailer
                        </Button>
                    )}
                    {canSendToPhone && (
                        <Button
                            variant='outlined'
                            color='inherit'
                            startIcon={sendState === 'sending' ? <CircularProgress size={16} /> : <PhoneAndroid />}
                            onClick={sendToPhone}
                            disabled={sendState === 'sending' || sendState === 'sent'}
                        >
                            {sendState === 'sent' ? 'Sent to your phone' : 'Send to my phone'}
                        </Button>
                    )}
                </Stack>
                {sendState === 'sent' && <Alert severity='success' sx={{ mb: 2 }}>Tap the notification on your phone to pick a download.</Alert>}
                {sendState === 'failed' && <Alert severity='error' sx={{ mb: 2 }}>The notification could not be sent.</Alert>}

                {item.Overview && <Typography sx={{ mb: 2 }}>{item.Overview}</Typography>}
                {item.BecauseOf.length > 0 && (
                    <Typography variant='body2' color='text.secondary'>
                        Suggested because of {item.BecauseOf.join(', ')}.
                    </Typography>
                )}

                {/* Quieter: tidying the list, and the source */}
                <Stack
                    direction='row'
                    spacing={1}
                    useFlexGap
                    flexWrap='wrap'
                    alignItems='center'
                    sx={{ mt: 2.5, pt: 1.5, borderTop: 1, borderColor: 'divider' }}
                >
                    <Tooltip title='Seen it elsewhere. Hides it, and it still counts toward your suggestions.'>
                        <Button variant='text' color='inherit' size='small' startIcon={<DoneAll />} onClick={hideWatched}>
                            Already watched
                        </Button>
                    </Tooltip>
                    <Button variant='text' color='inherit' size='small' startIcon={<Block />} onClick={hideNotInterested}>
                        Not interested
                    </Button>
                    <Box sx={{ flex: 1 }} />
                    {item.TmdbUrl && (
                        <Button variant='text' color='inherit' size='small' endIcon={<OpenInNew />} href={item.TmdbUrl} target='_blank' rel='noopener noreferrer'>
                            TMDb
                        </Button>
                    )}
                </Stack>
            </DialogContent>
        </Dialog>
    );
};

const Discover: FC = () => {
    const { api, user } = useApi();
    const queryClient = useQueryClient();
    const [ selected, setSelected ] = useState<DiscoverItem | null>(null);
    const [ refreshing, setRefreshing ] = useState(false);
    const [ lastHidden, setLastHidden ] = useState<HiddenEntry | null>(null);
    const onCloseDetails = useCallback(() => setSelected(null), []);
    const queryKey = useMemo(() => [ 'Discover', 'v2', user?.Id ], [ user ]);

    const callHidden = useCallback((method: 'post' | 'delete', item: DiscoverItem, reason?: HideReason) => (
        api!.axiosInstance.request({
            method,
            url: `${api!.basePath}/Discover/Hidden`,
            params: { type: item.Type, tmdbId: item.TmdbId, reason, userId: user?.Id },
            headers: { Authorization: api!.authorizationHeader }
        })
    ), [ api, user ]);

    const onHide = useCallback(async (item: DiscoverItem, reason: HideReason) => {
        const current = queryClient.getQueryData<DiscoverResult>(queryKey);
        const same = (i: DiscoverItem) => i.Type === item.Type && i.TmdbId === item.TmdbId;
        const places = current ? ROW_KEYS.flatMap(row => {
            const index = current[row].findIndex(same);
            return index >= 0 ? [ { row, index } ] : [];
        }) : [];

        if (current) {
            queryClient.setQueryData<DiscoverResult>(queryKey, {
                ...current,
                ForYou: current.ForYou.filter(i => !same(i)),
                TrendingMovies: current.TrendingMovies.filter(i => !same(i)),
                TrendingShows: current.TrendingShows.filter(i => !same(i))
            });
        }
        setSelected(null);
        setLastHidden({ item, reason, places });

        try {
            await callHidden('post', item, reason);
        } catch {
            // Put it back if the server did not take it
            if (current) queryClient.setQueryData(queryKey, current);
            setLastHidden(null);
        }
    }, [ callHidden, queryClient, queryKey ]);

    const onUndo = useCallback(async () => {
        const entry = lastHidden;
        if (!entry) return;
        setLastHidden(null);
        await callHidden('delete', entry.item);
        const current = queryClient.getQueryData<DiscoverResult>(queryKey);
        if (!current) return;
        const next = { ...current };
        for (const { row, index } of entry.places) {
            const list = [ ...next[row] ];
            list.splice(Math.min(index, list.length), 0, entry.item);
            next[row] = list;
        }
        queryClient.setQueryData(queryKey, next);
    }, [ callHidden, lastHidden, queryClient, queryKey ]);

    const onSnackbarClose = useCallback((_event: unknown, why?: string) => {
        if (why !== 'clickaway') setLastHidden(null);
    }, []);

    const fetchDiscover = useCallback(async (refresh: boolean) => {
        const response = await api!.axiosInstance.get<DiscoverResult>(
            `${api!.basePath}/Discover`,
            {
                params: { userId: user?.Id, refresh },
                headers: { Authorization: api!.authorizationHeader }
            });
        return response.data;
    }, [ api, user ]);

    const { data, isPending, isError } = useQuery({
        queryKey: [ 'Discover', 'v2', user?.Id ],
        queryFn: () => fetchDiscover(false),
        enabled: !!api && !!user,
        staleTime: 30 * 60 * 1000,
        // Not saved in the browser between visits: the server keeps the lists, and a saved copy would outlive fixes
        meta: { persist: false }
    });

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            queryClient.setQueryData([ 'Discover', 'v2', user?.Id ], await fetchDiscover(true));
        } finally {
            setRefreshing(false);
        }
    }, [ fetchDiscover, queryClient, user ]);

    let hiddenMessage = '';
    if (lastHidden) {
        const what = lastHidden.reason === 'Watched' ? 'marked as watched' : 'not interested';
        hiddenMessage = `${lastHidden.item.Name}: ${what}. It won't be suggested again.`;
    }

    return (
        <Page id='discoverPage' className='mainAnimatedPage libraryPage' title='Discover' isBackButtonEnabled={false}>
            <Box className='padded-left padded-right' sx={{ pt: 3, pb: 4 }}>
                <Stack direction='row' alignItems='center' spacing={1} sx={{ mb: 3 }}>
                    <Typography variant='h4' component='h1'>Discover</Typography>
                    <Tooltip title='New suggestions'>
                        <span>
                            <IconButton onClick={onRefresh} disabled={refreshing || isPending} aria-label='New suggestions'>
                                {refreshing ? <CircularProgress size={20} /> : <Refresh />}
                            </IconButton>
                        </span>
                    </Tooltip>
                </Stack>

                {isPending && (
                    <Stack direction='row' spacing={2} alignItems='center'>
                        <CircularProgress size={24} />
                        <Typography>Looking for movies and shows you don&apos;t have yet…</Typography>
                    </Stack>
                )}
                {isError && <Alert severity='error'>Suggestions could not be loaded. TMDb may be unreachable.</Alert>}

                {data && (
                    <>
                        <Row
                            title='Recommended for you'
                            subtitle='Like the movies and shows in your library, favourites first'
                            items={data.ForYou}
                            onOpen={setSelected}
                        />
                        <Row title='Trending movies' subtitle='Popular this week' items={data.TrendingMovies} onOpen={setSelected} />
                        <Row title='Trending shows' subtitle='Popular this week' items={data.TrendingShows} onOpen={setSelected} />
                        {!data.ForYou.length && !data.TrendingMovies.length && !data.TrendingShows.length && (
                            <Typography>No suggestions right now.</Typography>
                        )}
                    </>
                )}
            </Box>

            <DetailsDialog item={selected} canSendToPhone={!!data?.CanSendToPhone} onClose={onCloseDetails} onHide={onHide} />

            <Snackbar
                open={!!lastHidden}
                autoHideDuration={8000}
                onClose={onSnackbarClose}
                message={hiddenMessage}
                action={<Button color='primary' size='small' onClick={onUndo}>Undo</Button>}
            />
        </Page>
    );
};

export default Discover;
