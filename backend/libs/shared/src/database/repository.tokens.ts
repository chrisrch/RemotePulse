export const DB_CLIENT = Symbol('DB_CLIENT'); // 'mysql' | 'postgres' | 'mongodb'
export const SQL_EXECUTOR = Symbol('SQL_EXECUTOR');
export const MONGO_DB = Symbol('MONGO_DB');
export const MONGO_CLIENT = Symbol('MONGO_CLIENT');

export type DbClientType = 'mysql' | 'postgres' | 'mongodb';
export const DB_CLIENT_TYPES: DbClientType[] = ['mysql', 'postgres', 'mongodb'];
