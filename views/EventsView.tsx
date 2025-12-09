import React, { useState, useEffect } from 'react';
import { GameEvent, UserProgress } from '../types';
import { activateEvent, isEventActive, getAllEvents, getUpcomingEvents, getActiveEvents, getBossAttemptsRemaining } from '../utils/eventManager';
import { ChevronLeft, Clock, Gift, Lock, Calendar, Star, Zap, Trophy, Target, Hexagon } from 'lucide-react';

interface EventsViewProps {
    user: UserProgress;
    onBack: () => void;
    onUpdateUser: (user: UserProgress) => void;
    onPlayEvent: (eventId: string) => void;
}

const EventsView: React.FC<EventsViewProps> = ({ user, onBack, onUpdateUser, onPlayEvent }) => {
    const [selectedEvent, setSelectedEvent] = useState<GameEvent | null>(null);
    const [activeEvents, setActiveEvents] = useState<GameEvent[]>([]);
    const [upcomingEvents, setUpcomingEvents] = useState<GameEvent[]>([]);
    const allEvents = getAllEvents();

    const handleParticipate = (eventId: string) => {
        const updatedUser = activateEvent(user, eventId);
        onUpdateUser(updatedUser);

        // Update selected event to reflect active status
        const event = allEvents.find(e => e.id === eventId);
        if (event) {
            setSelectedEvent({
                ...event,
                active: true,
                startTime: Date.now(),
                endTime: Date.now() + (48 * 60 * 60 * 1000)
            });
        }
    };

    useEffect(() => {
        // Load both active and upcoming events
        const active = getActiveEvents();
        const upcoming = getUpcomingEvents();

        setActiveEvents(active);
        setUpcomingEvents(upcoming);
    }, []);

    const getTimeRemaining = (endTime: number) => {
        const remaining = endTime - Date.now();
        const hours = Math.floor(remaining / (60 * 60 * 1000));
        const minutes = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));

        if (hours > 0) {
            return `${hours}h ${minutes}m`;
        } else if (minutes > 0) {
            return `${minutes}m`;
        } else {
            return 'Ending soon';
        }
    };

    const getTimeUntilStart = (startTime: number) => {
        const remaining = startTime - Date.now();
        const days = Math.floor(remaining / (24 * 60 * 60 * 1000));
        const hours = Math.floor((remaining % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));

        if (days > 0) {
            return `${days} days`;
        } else if (hours > 0) {
            return `${hours} hours`;
        } else {
            return 'Starting soon';
        }
    };

    const getEventIcon = (type: string) => {
        switch (type) {
            case 'bomb': return <Target className="w-6 h-6" />;
            case 'boss': return <Trophy className="w-6 h-6" />;
            case 'xp': return <Star className="w-6 h-6" />;
            case 'color': return <Hexagon className="w-6 h-6" />;
            case 'special': return <Gift className="w-6 h-6" />;
            default: return <Calendar className="w-6 h-6" />;
        }
    };

    const getEventGradient = (type: string) => {
        switch (type) {
            case 'bomb': return 'from-red-500 to-orange-500';
            case 'boss': return 'from-purple-500 to-pink-500';
            case 'xp': return 'from-blue-500 to-cyan-500';
            case 'color': return 'from-green-500 to-emerald-500';
            case 'special': return 'from-yellow-500 to-amber-500';
            default: return 'from-gray-500 to-gray-600';
        }
    };

    const EventCard = ({ event, isUpcoming = false }: { event: GameEvent; isUpcoming?: boolean }) => (
        <div
            className={`relative overflow-hidden rounded-xl border-2 ${isUpcoming
                ? 'border-gray-700 bg-gray-800/50'
                : 'border-transparent bg-gradient-to-br ' + getEventGradient(event.type)
                } p-4 cursor-pointer transform transition-all duration-300 hover:scale-105 hover:shadow-xl`}
            onClick={() => setSelectedEvent(event)}
        >
            {isUpcoming && (
                <div className="absolute top-2 right-2 bg-gray-700 rounded-full p-1">
                    <Lock className="w-4 h-4 text-gray-400" />
                </div>
            )}

            <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                    <div className={`p-2 rounded-lg ${isUpcoming ? 'bg-gray-700' : 'bg-white/20'}`}>
                        {getEventIcon(event.type)}
                    </div>
                    <div>
                        <h3 className={`font-bold text-lg ${isUpcoming ? 'text-gray-300' : 'text-white'}`}>
                            {event.name}
                        </h3>
                        <p className={`text-sm ${isUpcoming ? 'text-gray-400' : 'text-white/80'}`}>
                            {isUpcoming ? 'Coming Soon' : 'ACTIVE'}
                        </p>
                    </div>
                </div>
            </div>

            <p className={`text-sm mb-3 ${isUpcoming ? 'text-gray-400' : 'text-white/90'}`}>
                {event.description.substring(0, 80)}...
            </p>

            <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">
                    <Clock className={`w-4 h-4 ${isUpcoming ? 'text-gray-500' : 'text-white/70'}`} />
                    <span className={`text-xs ${isUpcoming ? 'text-gray-500' : 'text-white/70'}`}>
                        {isUpcoming ? getTimeUntilStart(event.startTime) : getTimeRemaining(event.endTime)}
                    </span>
                </div>

                {/* Boss Attempts Display */}
                {event.type === 'boss' && !isUpcoming && (
                    <div className="flex items-center gap-1 bg-black/20 px-2 py-1 rounded-lg">
                        <Target className="w-3 h-3 text-white/90" />
                        <span className="text-xs font-bold text-white">
                            Attempts: {getBossAttemptsRemaining(user)}/2
                        </span>
                    </div>
                )}

                <div className="flex items-center gap-1">
                    <Gift className={`w-4 h-4 ${isUpcoming ? 'text-gray-500' : 'text-white/70'}`} />
                    <span className={`text-xs ${isUpcoming ? 'text-gray-500' : 'text-white/70'}`}>
                        {event.rewards.gems} gems
                    </span>
                </div>
            </div>
        </div>
    );

    if (selectedEvent) {
        return (
            <div className="flex-1 flex flex-col bg-gradient-to-br from-slate-900 to-slate-800 text-white p-4">
                <div className="flex items-center gap-3 mb-6">
                    <button
                        onClick={() => setSelectedEvent(null)}
                        className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                    >
                        <ChevronLeft className="w-6 h-6" />
                    </button>
                    <h1 className="text-2xl font-bold">Event Details</h1>
                </div>

                <div className={`max-w-md mx-auto w-full bg-gradient-to-br ${getEventGradient(selectedEvent.type)} rounded-2xl p-6 shadow-2xl`}>
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-3 bg-white/20 rounded-xl">
                            {getEventIcon(selectedEvent.type)}
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold text-white">{selectedEvent.name}</h2>
                            <p className="text-white/80">
                                {isEventActive(user, selectedEvent.id) ? 'ACTIVE' : 'Coming Soon'}
                            </p>
                        </div>
                    </div>

                    <div className="bg-white/10 rounded-xl p-4 mb-4">
                        <h3 className="font-semibold text-white mb-2">Description</h3>
                        <p className="text-white/90 text-sm">{selectedEvent.description}</p>
                    </div>

                    <div className="bg-white/10 rounded-xl p-4 mb-4">
                        <h3 className="font-semibold text-white mb-2">Rewards</h3>
                        <div className="grid grid-cols-3 gap-3">
                            <div className="text-center">
                                <div className="text-2xl mb-1">💰</div>
                                <div className="text-white font-bold">{selectedEvent.rewards.coins}</div>
                                <div className="text-white/70 text-xs">Coins</div>
                            </div>
                            <div className="text-center">
                                <div className="text-2xl mb-1">💎</div>
                                <div className="text-white font-bold">{selectedEvent.rewards.gems}</div>
                                <div className="text-white/70 text-xs">Gems</div>
                            </div>
                            <div className="text-center">
                                <div className="text-2xl mb-1">🎁</div>
                                <div className="text-white font-bold">
                                    {Object.values(selectedEvent.rewards.boosters).reduce((a: number, b: number) => a + b, 0)}
                                </div>
                                <div className="text-white/70 text-xs">Boosters</div>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white/10 rounded-xl p-4 mb-6">
                        <h3 className="font-semibold text-white mb-2">Schedule</h3>
                        <div className="space-y-2">
                            <div className="flex items-center gap-2">
                                <Calendar className="w-4 h-4 text-white/70" />
                                <span className="text-white/90 text-sm">
                                    {selectedEvent.active ? 'Ends in:' : 'Starts in:'}
                                </span>
                                <span className="text-white font-bold text-sm">
                                    {selectedEvent.active ? getTimeRemaining(selectedEvent.endTime) : getTimeUntilStart(selectedEvent.startTime)}
                                </span>
                            </div>
                        </div>
                    </div>

// ... (previous imports)

                    <div className="flex gap-3">
                        {isEventActive(user, selectedEvent.id) ? (
                            <button
                                onClick={() => {
                                    onPlayEvent(selectedEvent.id);
                                }}
                                className="flex-1 bg-green-500 hover:bg-green-600 text-white font-bold py-3 rounded-xl shadow-lg transform transition-all hover:scale-105 active:scale-95 flex items-center justify-center gap-2"
                            >
                                <Zap className="w-5 h-5 fill-current" />
                                PLAY NOW
                            </button>
                        ) : (
                            <button
                                onClick={() => handleParticipate(selectedEvent.id)}
                                disabled={user.participatingEvents?.includes(selectedEvent.id)}
                                className={`flex-1 font-bold py-3 rounded-xl transition-colors ${user.participatingEvents?.includes(selectedEvent.id)
                                    ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                                    : 'bg-white text-gray-900 hover:bg-white/90'
                                    }`}
                            >
                                {user.participatingEvents?.includes(selectedEvent.id) ? 'Registered' : 'Participate'}
                            </button>
                        )}
                        <button
                            onClick={() => setSelectedEvent(null)}
                            className="flex-1 bg-white/20 text-white font-bold py-3 rounded-xl hover:bg-white/30 transition-colors"
                        >
                            OK
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col bg-gradient-to-br from-slate-900 to-slate-800 text-white p-4">
            <div className="flex items-center gap-3 mb-6">
                <button
                    onClick={onBack}
                    className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                >
                    <ChevronLeft className="w-6 h-6" />
                </button>
                <h1 className="text-2xl font-bold">Events Center</h1>
            </div>

            <div className="flex-1 overflow-y-auto space-y-6">
                {/* Active Events Section */}
                <div>
                    <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                        <Zap className="w-5 h-5 text-yellow-400" />
                        Active Events
                    </h2>
                    <div className="space-y-3">
                        {activeEvents.length > 0 ? (
                            activeEvents.map(event => (
                                <EventCard key={event.id} event={event} />
                            ))
                        ) : (
                            <div className="bg-gray-800/50 rounded-xl p-6 text-center">
                                <Calendar className="w-12 h-12 text-gray-600 mx-auto mb-2" />
                                <p className="text-gray-400">No active events at the moment</p>
                                <p className="text-gray-500 text-sm">Check back soon for new events!</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Upcoming Events */}
                <div>
                    <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                        <Clock className="w-5 h-5 text-blue-400" />
                        Upcoming Events
                    </h2>
                    <div className="space-y-3">
                        {upcomingEvents.length > 0 ? (
                            upcomingEvents.map(event => (
                                <EventCard key={event.id} event={event} isUpcoming />
                            ))
                        ) : (
                            <div className="bg-gray-800/50 rounded-xl p-6 text-center">
                                <Calendar className="w-12 h-12 text-gray-600 mx-auto mb-2" />
                                <p className="text-gray-400">No upcoming events</p>
                                <p className="text-gray-500 text-sm">All events are currently active!</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default EventsView;
