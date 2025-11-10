import fs from 'fs';
import path from 'path';
import { CONFIG, EVENTS } from './Constants.js';

/**
 * Group Metadata Cache Manager
 * Caches group metadata to improve performance and reduce API calls
 */
export class GroupMetadataCache {
  constructor(sessionId, cacheFolder = './cache/groups') {
    this.sessionId = sessionId;
    this.cacheFolder = path.resolve(cacheFolder, sessionId);
    this.cache = new Map();
    this.cacheExpiry = 30 * 60 * 1000; // 30 minutes
    this.maxCacheSize = 1000;

    // Ensure cache directory exists
    this.ensureCacheDirectory();

    // Load existing cache
    this.loadCacheFromDisk();
  }

  /**
   * Ensure cache directory exists
   */
  ensureCacheDirectory() {
    if (!fs.existsSync(this.cacheFolder)) {
      fs.mkdirSync(this.cacheFolder, { recursive: true });
    }
  }

  /**
   * Load cache from disk
   */
  loadCacheFromDisk() {
    try {
      const cacheFile = path.join(this.cacheFolder, 'group_cache.json');
      if (fs.existsSync(cacheFile)) {
        const data = fs.readFileSync(cacheFile, 'utf8');
        const cacheData = JSON.parse(data);

        // Filter expired entries
        const now = Date.now();
        Object.entries(cacheData).forEach(([key, value]) => {
          if (value.expiresAt > now) {
            this.cache.set(key, value);
          }
        });

        console.log(`📁 Loaded ${this.cache.size} group metadata entries from cache for session ${this.sessionId}`);
      }
    } catch (error) {
      console.error(`❌ Error loading group cache for session ${this.sessionId}:`, error);
    }
  }

  /**
   * Save cache to disk
   */
  saveCacheToDisk() {
    try {
      const cacheFile = path.join(this.cacheFolder, 'group_cache.json');
      const cacheData = Object.fromEntries(this.cache);
      fs.writeFileSync(cacheFile, JSON.stringify(cacheData, null, 2));
    } catch (error) {
      console.error(`❌ Error saving group cache for session ${this.sessionId}:`, error);
    }
  }

  /**
   * Get cached group metadata
   * @param {string} groupId - Group ID (JID)
   * @returns {Object|null} Cached metadata or null
   */
  get(groupId) {
    const cached = this.cache.get(groupId);

    if (!cached) {
      return null;
    }

    // Check if cache is expired
    if (Date.now() > cached.expiresAt) {
      this.cache.delete(groupId);
      return null;
    }

    // Update last accessed time
    cached.lastAccessed = Date.now();
    cached.accessCount = (cached.accessCount || 0) + 1;

    return cached.data;
  }

  /**
   * Set group metadata cache
   * @param {string} groupId - Group ID (JID)
   * @param {Object} metadata - Group metadata
   * @param {number} customTtl - Custom TTL in milliseconds
   */
  set(groupId, metadata, customTtl = null) {
    const ttl = customTtl || this.cacheExpiry;
    const expiresAt = Date.now() + ttl;

    const cacheEntry = {
      data: metadata,
      cachedAt: Date.now(),
      expiresAt,
      lastAccessed: Date.now(),
      accessCount: 0,
      groupId,
      sessionId: this.sessionId
    };

    this.cache.set(groupId, cacheEntry);

    // Clean up if cache is too large
    if (this.cache.size > this.maxCacheSize) {
      this.cleanupCache();
    }

    // Debounced save to disk
    this.debouncedSave();
  }

  /**
   * Check if group metadata is cached and valid
   * @param {string} groupId - Group ID
   * @returns {boolean} True if cached and valid
   */
  has(groupId) {
    return this.get(groupId) !== null;
  }

  /**
   * Delete cached metadata for group
   * @param {string} groupId - Group ID
   */
  delete(groupId) {
    this.cache.delete(groupId);
    this.debouncedSave();
  }

  /**
   * Clear all cache
   */
  clear() {
    this.cache.clear();
    this.saveCacheToDisk();
    console.log(`🗑️ Cleared group metadata cache for session ${this.sessionId}`);
  }

  /**
   * Clean up expired and least recently used entries
   */
  cleanupCache() {
    const now = Date.now();
    const entries = Array.from(this.cache.entries());

    // Remove expired entries
    entries.forEach(([key, value]) => {
      if (now > value.expiresAt) {
        this.cache.delete(key);
      }
    });

    // If still too large, remove least recently used entries
    if (this.cache.size > this.maxCacheSize) {
      const sortedEntries = Array.from(this.cache.entries())
        .sort((a, b) => a[1].lastAccessed - b[1].lastAccessed);

      const entriesToRemove = sortedEntries.slice(0, this.cache.size - this.maxCacheSize);
      entriesToRemove.forEach(([key]) => this.cache.delete(key));
    }

    console.log(`🧹 Cleaned up group metadata cache for session ${this.sessionId} (${this.cache.size} entries remaining)`);
  }

  /**
   * Get cache statistics
   * @returns {Object} Cache statistics
   */
  getStats() {
    const entries = Array.from(this.cache.values());
    const now = Date.now();

    const stats = {
      sessionId: this.sessionId,
      totalEntries: this.cache.size,
      maxSize: this.maxCacheSize,
      cacheHitRate: this.calculateHitRate(),
      expiredEntries: entries.filter(e => now > e.expiresAt).length,
      memoryUsage: JSON.stringify(Object.fromEntries(this.cache)).length,
      oldestEntry: entries.length > 0 ? Math.min(...entries.map(e => e.cachedAt)) : null,
      newestEntry: entries.length > 0 ? Math.max(...entries.map(e => e.cachedAt)) : null,
      mostAccessed: entries.length > 0 ?
        entries.reduce((max, e) => (e.accessCount || 0) > (max.accessCount || 0) ? e : max) : null
    };

    return stats;
  }

  /**
   * Calculate cache hit rate
   * @returns {number} Hit rate percentage
   */
  calculateHitRate() {
    const entries = Array.from(this.cache.values());
    if (entries.length === 0) return 0;

    const totalAccesses = entries.reduce((sum, e) => sum + (e.accessCount || 0), 0);
    const age = Date.now() - Math.min(...entries.map(e => e.cachedAt));

    return age > 0 ? (totalAccesses / (age / 1000)) * 100 : 0;
  }

  /**
   * Refresh group metadata cache
   * @param {WhatsAppSession} session - WhatsApp session
   * @param {string} groupId - Group ID
   * @returns {Promise<Object>} Fresh metadata
   */
  async refreshGroupMetadata(session, groupId) {
    try {
      if (!session.socket) {
        throw new Error('Session socket not available');
      }

      console.log(`🔄 Refreshing metadata for group ${groupId} (session: ${this.sessionId})`);

      // Fetch fresh metadata from WhatsApp
      const metadata = await session.socket.groupMetadata(groupId);

      // Update cache
      this.set(groupId, metadata);

      console.log(`✅ Refreshed metadata for group ${metadata.subject}`);

      // Emit event
      if (session.emit) {
        session.emit(EVENTS.GROUP_METADATA_CACHED, {
          sessionId: this.sessionId,
          groupId,
          metadata,
          action: 'refreshed'
        });
      }

      return metadata;

    } catch (error) {
      console.error(`❌ Error refreshing group metadata ${groupId}:`, error);
      throw error;
    }
  }

  /**
   * Batch refresh multiple groups
   * @param {WhatsAppSession} session - WhatsApp session
   * @param {Array} groupIds - Array of group IDs
   * @returns {Promise<Object>} Refresh results
   */
  async batchRefreshGroups(session, groupIds) {
    const results = {
      success: [],
      failed: [],
      total: groupIds.length
    };

    console.log(`🔄 Batch refreshing ${groupIds.length} groups for session ${this.sessionId}`);

    for (const groupId of groupIds) {
      try {
        await this.refreshGroupMetadata(session, groupId);
        results.success.push(groupId);
      } catch (error) {
        results.failed.push({
          groupId,
          error: error.message
        });
      }
    }

    console.log(`✅ Batch refresh completed: ${results.success.length} success, ${results.failed.length} failed`);

    return results;
  }

  /**
   * Get cached groups with specific criteria
   * @param {Object} criteria - Filter criteria
   * @returns {Array} Matching groups
   */
  findGroups(criteria = {}) {
    const entries = Array.from(this.cache.entries());
    const now = Date.now();

    return entries
      .filter(([key, value]) => now <= value.expiresAt) // Only non-expired
      .filter(([key, value]) => {
        const metadata = value.data;

        // Apply filters
        if (criteria.subject && !metadata.subject?.toLowerCase().includes(criteria.subject.toLowerCase())) {
          return false;
        }

        if (criteria.owner && metadata.owner !== criteria.owner) {
          return false;
        }

        if (criteria.announce !== undefined && metadata.announce !== criteria.announce) {
          return false;
        }

        if (criteria.minParticipants && metadata.participants?.length < criteria.minParticipants) {
          return false;
        }

        if (criteria.maxParticipants && metadata.participants?.length > criteria.maxParticipants) {
          return false;
        }

        return true;
      })
      .map(([key, value]) => ({
        groupId: key,
        metadata: value.data,
        cachedAt: value.cachedAt,
        expiresAt: value.expiresAt,
        accessCount: value.accessCount || 0
      }));
  }

  /**
   * Debounced save to prevent excessive disk writes
   */
  debouncedSave = this.debounce(() => {
    this.saveCacheToDisk();
  }, 5000);

  /**
   * Debounce utility function
   * @param {Function} func - Function to debounce
   * @param {number} wait - Wait time in milliseconds
   * @returns {Function} Debounced function
   */
  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  /**
   * Export cache data
   * @returns {Object} Cache data
   */
  export() {
    return {
      sessionId: this.sessionId,
      stats: this.getStats(),
      groups: Object.fromEntries(this.cache)
    };
  }

  /**
   * Import cache data
   * @param {Object} data - Cache data to import
   */
  import(data) {
    if (data.sessionId !== this.sessionId) {
      throw new Error('Session ID mismatch');
    }

    if (data.groups) {
      this.cache.clear();
      Object.entries(data.groups).forEach(([key, value]) => {
        // Only import non-expired entries
        if (Date.now() <= value.expiresAt) {
          this.cache.set(key, value);
        }
      });

      this.saveCacheToDisk();
      console.log(`📥 Imported ${this.cache.size} group metadata entries for session ${this.sessionId}`);
    }
  }
}