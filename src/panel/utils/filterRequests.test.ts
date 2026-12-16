import { describe, it, expect } from 'vitest'
import { filterAndSortRequests, parseSearchQuery } from './filterRequests'
import { FilterState, NetworkRequest } from '../../types'

function makeReq(overrides: Partial<NetworkRequest>): NetworkRequest {
  return {
    id: 'r-1',
    url: 'https://api.example.com/v2/users',
    method: 'GET',
    status: 200,
    statusText: 'OK',
    time: 100,
    size: 500,
    mimeType: 'application/json',
    resourceType: 'fetch',
    requestHeaders: [],
    responseHeaders: [],
    requestBody: null,
    responseBody: null,
    startedDateTime: '',
    ...overrides,
  }
}

const baseFilter: FilterState = {
  search: '',
  statusFilter: 'all',
  methodFilter: 'all',
  resourceType: 'all',
}

describe('parseSearchQuery', () => {
  it('解析正向關鍵字與負向排除詞，並忽略孤立的連字號', () => {
    expect(parseSearchQuery('  api   -analytics  -ping  -  users ')).toEqual({
      includes: ['api', 'users'],
      excludes: ['analytics', 'ping'],
      highlightTerm: 'api',
    })
  })

  it('只有負向詞時 highlightTerm 為空字串', () => {
    expect(parseSearchQuery('-heartbeat')).toEqual({
      includes: [],
      excludes: ['heartbeat'],
      highlightTerm: '',
    })
  })
})

describe('filterAndSortRequests', () => {
  const sample = [
    makeReq({ id: '1', url: 'https://api.example.com/v2/users', method: 'GET', status: 200, time: 140, size: 1800 }),
    makeReq({ id: '2', url: 'https://api.example.com/v2/ping', method: 'GET', status: 200, time: 15, size: 64 }),
    makeReq({ id: '3', url: 'https://api.example.com/v2/orders', method: 'POST', status: 201, time: 420, size: 620 }),
    makeReq({ id: '4', url: 'https://api.example.com/v2/sessions', method: 'DELETE', status: 500, time: 85, size: 220 }),
  ]

  it('支援負向排除搜尋（如 api -ping -sessions）', () => {
    const res = filterAndSortRequests(sample, { ...baseFilter, search: 'api -ping -sessions' }, 'order')
    expect(res.map((r) => r.id)).toEqual(['1', '3'])
  })

  it('支援依 time、size、status 降冪排序且不改動原陣列', () => {
    expect(filterAndSortRequests(sample, baseFilter, 'time').map((r) => r.id)).toEqual(['3', '1', '4', '2'])
    expect(filterAndSortRequests(sample, baseFilter, 'size').map((r) => r.id)).toEqual(['1', '3', '4', '2'])
    expect(filterAndSortRequests(sample, baseFilter, 'status').map((r) => r.id)).toEqual(['4', '3', '1', '2'])
    expect(sample.map((r) => r.id)).toEqual(['1', '2', '3', '4'])
  })
})
