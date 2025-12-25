import {
	sqliteTable,
	text,
	integer,
	uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import { relations, sql } from 'drizzle-orm';

export const users = sqliteTable('users', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	username: text('username').unique().notNull(),
	password: text('password').notNull(),
	lastLoginToken: text('last_login_token'),
	createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(
		() => new Date()
	),
});

export const boardRooms = sqliteTable('board_rooms', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	ownerId: text('owner_id').notNull(),
	isPrivate: integer('is_private', { mode: 'boolean' }).default(false),
	password: text('password'),

	createdAt: integer('created_at', { mode: 'timestamp' }).default(
		sql`CURRENT_TIMESTAMP`
	),
});

// 你猜我画游戏房间表
export const guessDrawRooms = sqliteTable('guess_draw_rooms', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	ownerId: text('owner_id').notNull(),
	ownerName: text('owner_name').notNull(),
	maxPlayers: integer('max_players').notNull().default(8),
	currentPlayers: integer('current_players').notNull().default(0),
	totalRounds: integer('total_rounds').notNull().default(3),
	roundTimeLimit: integer('round_time_limit').notNull().default(60), // 秒
	isPrivate: integer('is_private', { mode: 'boolean' }).default(false),
	password: text('password'),
	status: text('status', { enum: ['waiting', 'playing', 'finished'] })
		.notNull()
		.default('waiting'),
	currentRound: integer('current_round').notNull().default(0),
	currentDrawerId: text('current_drawer_id'),
	currentWord: text('current_word'),
	wordHint: text('word_hint'),
	roundStartTime: integer('round_start_time', { mode: 'timestamp' }),
	createdAt: integer('created_at', { mode: 'timestamp' }).default(
		sql`CURRENT_TIMESTAMP`
	),
});

// 你猜我画游戏玩家表
export const guessDrawPlayers = sqliteTable('guess_draw_players', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	roomId: text('room_id')
		.notNull()
		.references(() => guessDrawRooms.id, { onDelete: 'cascade' }),
	userId: text('user_id').notNull(),
	username: text('username').notNull(),
	score: integer('score').notNull().default(0),
	hasGuessed: integer('has_guessed', { mode: 'boolean' }).default(false),
	isDrawing: integer('is_drawing', { mode: 'boolean' }).default(false),
	joinedAt: integer('joined_at', { mode: 'timestamp' }).default(
		sql`CURRENT_TIMESTAMP`
	),
});

// 你猜我画游戏已使用词语表
export const guessDrawUsedWords = sqliteTable('guess_draw_used_words', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	roomId: text('room_id')
		.notNull()
		.references(() => guessDrawRooms.id, { onDelete: 'cascade' }),
	word: text('word').notNull(),
	usedAt: integer('used_at', { mode: 'timestamp' }).default(
		sql`CURRENT_TIMESTAMP`
	),
});

// 词库表
export const guessDrawWords = sqliteTable('guess_draw_words', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	word: text('word').notNull().unique(),
	category: text('category').notNull().default('通用'),
	difficulty: integer('difficulty').notNull().default(1), // 1-5难度等级
	createdAt: integer('created_at', { mode: 'timestamp' }).default(
		sql`CURRENT_TIMESTAMP`
	),
});

export const strokes = sqliteTable('strokes', {
	id: text('id').primaryKey(),

	roomId: text('room_id')
		.notNull()
		.references(() => boardRooms.id, { onDelete: 'cascade' }),

	userId: text('user_id').notNull(),

	data: text('data', { mode: 'json' }).notNull(),

	isDeleted: integer('is_deleted', { mode: 'boolean' }).default(false),
	createdAt: integer('created_at', { mode: 'timestamp' }).default(
		sql`CURRENT_TIMESTAMP`
	),
});

export const viewStates = sqliteTable(
	'view_states',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),

		userId: text('user_id').notNull(),
		roomId: text('room_id').notNull(),

		offsetX: integer('offset_x').notNull(),
		offsetY: integer('offset_y').notNull(),
		scale: integer('scale').notNull(),

		updatedAt: integer('updated_at', { mode: 'timestamp' }).$defaultFn(
			() => new Date()
		),
	},
	(table) => [
		uniqueIndex('view_states_user_room_unique').on(table.userId, table.roomId),
	]
);

export const userStats = sqliteTable('user_stats', {
	id: integer('id').primaryKey({ autoIncrement: true }),

	userId: text('user_id').notNull().unique(),

	totalStrokes: integer('total_strokes').notNull().default(0),
	todayStrokes: integer('today_strokes').notNull().default(0),

	totalPixels: integer('total_pixels').notNull().default(0),
	todayPixels: integer('today_pixels').notNull().default(0),

	lastUpdated: integer('last_updated', { mode: 'timestamp' }).$defaultFn(
		() => new Date()
	),
});

// 颜色对抗游戏房间表
export const colorClashRooms = sqliteTable('color_clash_rooms', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	ownerId: text('owner_id').notNull(),
	ownerName: text('owner_name').notNull(),
	maxPlayers: integer('max_players').notNull().default(8),
	gameTime: integer('game_time').notNull().default(300), // 游戏时长（秒）
	canvasWidth: integer('canvas_width').notNull().default(800),
	canvasHeight: integer('canvas_height').notNull().default(600),
	isPrivate: integer('is_private', { mode: 'boolean' }).default(false),
	password: text('password'),
	status: text('status', { enum: ['waiting', 'playing', 'finished'] })
		.notNull()
		.default('waiting'),
	gameStartTime: integer('game_start_time', { mode: 'timestamp' }),
	gameEndTime: integer('game_end_time', { mode: 'timestamp' }),
	winnerId: text('winner_id'),
	createdAt: integer('created_at', { mode: 'timestamp' }).default(
		sql`CURRENT_TIMESTAMP`
	),
});

// 颜色对抗游戏玩家表
export const colorClashPlayers = sqliteTable('color_clash_players', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	roomId: text('room_id').notNull(),
	userId: text('user_id').notNull(),
	username: text('username').notNull(),
	color: text('color').notNull(), // RGB颜色字符串，如 "rgb(255,0,0)"
	score: integer('score').notNull().default(0), // 占领的像素数量
	isConnected: integer('is_connected', { mode: 'boolean' }).default(true),
	lastActivity: integer('last_activity', { mode: 'timestamp' }).$defaultFn(
		() => new Date()
	),
	createdAt: integer('created_at', { mode: 'timestamp' }).default(
		sql`CURRENT_TIMESTAMP`
	),
});

// 全局通知表
export const notifications = sqliteTable('notifications', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	userId: text('user_id').notNull(),
	title: text('title').notNull(),
	content: text('content').notNull(),
	type: text('type', { enum: ['info', 'success', 'warning', 'error'] }).default(
		'info'
	),
	category: text('category', {
		enum: ['system', 'board', 'guess_draw', 'color_clash', 'friend_request'],
	}).default('system'),
	link: text('link'),
	metadata: text('metadata', { mode: 'json' }),
	isRead: integer('is_read', { mode: 'boolean' }).default(false),
	createdAt: integer('created_at', { mode: 'timestamp' }).default(
		sql`CURRENT_TIMESTAMP`
	),
});

// 好友关系表
export const friends = sqliteTable(
	'friends',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		userId: text('user_id').notNull(),
		friendId: text('friend_id').notNull(),
		status: text('status', { enum: ['pending', 'accepted', 'blocked'] })
			.notNull()
			.default('pending'),
		createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
	},
	(table) => [
		uniqueIndex('friends_user_friend_unique').on(table.userId, table.friendId),
	]
);

// 聊天消息表
export const messages = sqliteTable('messages', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	senderId: text('sender_id').notNull(),
	receiverId: text('receiver_id'), // 私聊时为接收者ID，群聊时为null
	roomId: text('room_id'), // 群聊时为房间ID，私聊时为null
	content: text('content').notNull(),
	type: text('type', { enum: ['text', 'image', 'system'] }).default('text'),
	isRead: integer('is_read', { mode: 'boolean' }).default(false),
	createdAt: integer('created_at', { mode: 'timestamp' }).default(
		sql`CURRENT_TIMESTAMP`
	),
});

// 聊天房间表（用于群聊）
export const chatRooms = sqliteTable('chat_rooms', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	ownerId: text('owner_id').notNull(),
	isPrivate: integer('is_private', { mode: 'boolean' }).default(false),
	createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(
		() => new Date()
	),
});

// 聊天房间成员表
export const chatRoomMembers = sqliteTable('chat_room_members', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	roomId: text('room_id')
		.notNull()
		.references(() => chatRooms.id, { onDelete: 'cascade' }),
	userId: text('user_id').notNull(),
	joinedAt: integer('joined_at', { mode: 'timestamp' }).default(
		sql`CURRENT_TIMESTAMP`
	),
});

// Relations

export const boardRoomsRelations = relations(boardRooms, ({ many }) => ({
	strokes: many(strokes),
}));

export const strokesRelations = relations(strokes, ({ one }) => ({
	room: one(boardRooms, {
		fields: [strokes.roomId],
		references: [boardRooms.id],
	}),
}));

// 你猜我画游戏关系
export const guessDrawRoomsRelations = relations(
	guessDrawRooms,
	({ many }) => ({
		players: many(guessDrawPlayers),
		usedWords: many(guessDrawUsedWords),
	})
);

export const guessDrawPlayersRelations = relations(
	guessDrawPlayers,
	({ one }) => ({
		room: one(guessDrawRooms, {
			fields: [guessDrawPlayers.roomId],
			references: [guessDrawRooms.id],
		}),
	})
);

export const guessDrawUsedWordsRelations = relations(
	guessDrawUsedWords,
	({ one }) => ({
		room: one(guessDrawRooms, {
			fields: [guessDrawUsedWords.roomId],
			references: [guessDrawRooms.id],
		}),
	})
);

// 颜色对抗游戏房间关系
export const colorClashRoomsRelations = relations(
	colorClashRooms,
	({ many }) => ({
		players: many(colorClashPlayers),
	})
);

// 聊天房间关系
export const chatRoomsRelations = relations(chatRooms, ({ many, one }) => ({
	members: many(chatRoomMembers),
	messages: many(messages),
	owner: one(users, {
		fields: [chatRooms.ownerId],
		references: [users.id],
	}),
}));

export const chatRoomMembersRelations = relations(
	chatRoomMembers,
	({ one }) => ({
		room: one(chatRooms, {
			fields: [chatRoomMembers.roomId],
			references: [chatRooms.id],
		}),
		user: one(users, {
			fields: [chatRoomMembers.userId],
			references: [users.id],
		}),
	})
);

// 消息关系
export const messagesRelations = relations(messages, ({ one }) => ({
	sender: one(users, {
		fields: [messages.senderId],
		references: [users.id],
	}),
	receiver: one(users, {
		fields: [messages.receiverId],
		references: [users.id],
	}),
	room: one(chatRooms, {
		fields: [messages.roomId],
		references: [chatRooms.id],
	}),
}));

// 好友关系
export const friendsRelations = relations(friends, ({ one }) => ({
	user: one(users, {
		fields: [friends.userId],
		references: [users.id],
	}),
	friend: one(users, {
		fields: [friends.friendId],
		references: [users.id],
	}),
}));
