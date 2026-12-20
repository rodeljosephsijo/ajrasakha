import 'reflect-metadata';
import {describe, it, expect, beforeEach, vi} from 'vitest';
import {BadRequestError} from 'routing-controllers';
import {ChemicalService} from '../services/ChemicalService.js';
import {IChemical} from '#root/shared/interfaces/models.js';
import {IChemicalRepository} from '#root/shared/database/interfaces/IChemicalRepository.js';

// ── Shared mock data ──────────────────────────────────────────────────────────

const userId = '664f00000000000000000001';
const chemicalId = '664f1a2b3c4d5e6f7a8b9c0d';

const mockChemical: IChemical = {
  _id: chemicalId,
  name: 'Paraquat',
  status: 'Banned',
  createdBy: userId,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

const mockPaginatedResult = {
  chemicals: [mockChemical],
  totalCount: 1,
  totalPages: 1,
};

// ── Mock repository ───────────────────────────────────────────────────────────

const mockRepo = {
  createChemical: vi.fn(),
  getAllChemicals: vi.fn(),
  getChemicalById: vi.fn(),
  updateChemical: vi.fn(),
  deleteChemical: vi.fn(),
  findByName: vi.fn(),
};

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('ChemicalService', () => {
  let service: ChemicalService;

  beforeEach(() => {
    vi.resetAllMocks();
    service = new ChemicalService(mockRepo as unknown as IChemicalRepository);
  });

  // ── createChemical ──────────────────────────────────────────────────────────

  describe('createChemical', () => {
    const dto = {name: 'Paraquat', status: 'Banned' as const};

    it('forwards name, status, and createdBy and returns the created chemical', async () => {
      mockRepo.createChemical.mockResolvedValue(mockChemical);

      const result = await service.createChemical(dto, userId);

      expect(mockRepo.createChemical).toHaveBeenCalledTimes(1);
      expect(mockRepo.createChemical).toHaveBeenCalledWith(
        dto.name,
        dto.status,
        userId,
      );
      expect(result).toEqual(mockChemical);
    });

    it('propagates BadRequestError (400) on duplicate chemical name', async () => {
      mockRepo.createChemical.mockRejectedValue(
        new BadRequestError('Chemical with name "Paraquat" already exists.'),
      );

      await expect(service.createChemical(dto, userId)).rejects.toMatchObject({
        httpCode: 400,
        message: 'Chemical with name "Paraquat" already exists.',
      });
    });

    it('propagates unexpected repository errors', async () => {
      const dbError = new Error('DB connection lost');
      mockRepo.createChemical.mockRejectedValue(dbError);

      await expect(service.createChemical(dto, userId)).rejects.toThrow(
        'DB connection lost',
      );
    });
  });

  // ── getAllChemicals ─────────────────────────────────────────────────────────

  describe('getAllChemicals', () => {
    it('passes query parameters and returns paginated chemicals', async () => {
      const query = {
        search: 'Para',
        sort: 'newest' as const,
        page: 2,
        limit: 10,
      };
      mockRepo.getAllChemicals.mockResolvedValue(mockPaginatedResult);

      const result = await service.getAllChemicals(query);

      expect(mockRepo.getAllChemicals).toHaveBeenCalledTimes(1);
      expect(mockRepo.getAllChemicals).toHaveBeenCalledWith(query);
      expect(result).toEqual(mockPaginatedResult);
    });

    it('works cleanly with no query parameters', async () => {
      mockRepo.getAllChemicals.mockResolvedValue(mockPaginatedResult);

      const result = await service.getAllChemicals();

      expect(mockRepo.getAllChemicals).toHaveBeenCalledTimes(1);
      expect(mockRepo.getAllChemicals).toHaveBeenCalledWith(undefined);
      expect(result).toEqual(mockPaginatedResult);
    });

    it('handles empty result sets', async () => {
      const emptyResult = {chemicals: [], totalCount: 0, totalPages: 0};
      mockRepo.getAllChemicals.mockResolvedValue(emptyResult);

      const result = await service.getAllChemicals({search: 'nonexistent'});

      expect(mockRepo.getAllChemicals).toHaveBeenCalledTimes(1);
      expect(mockRepo.getAllChemicals).toHaveBeenCalledWith({
        search: 'nonexistent',
      });
      expect(result).toEqual(emptyResult);
    });

    it('propagates repository errors when fetching chemicals fails', async () => {
      mockRepo.getAllChemicals.mockRejectedValue(new Error('Query failed'));

      await expect(service.getAllChemicals()).rejects.toThrow('Query failed');
    });
  });

  // ── getChemicalById ─────────────────────────────────────────────────────────

  describe('getChemicalById', () => {
    it('returns the matching chemical when found', async () => {
      mockRepo.getChemicalById.mockResolvedValue(mockChemical);

      const result = await service.getChemicalById(chemicalId);

      expect(mockRepo.getChemicalById).toHaveBeenCalledTimes(1);
      expect(mockRepo.getChemicalById).toHaveBeenCalledWith(chemicalId);
      expect(result).toEqual(mockChemical);
    });

    it('returns null when chemical is not found', async () => {
      const missingId = '000000000000000000000000';
      mockRepo.getChemicalById.mockResolvedValue(null);

      const result = await service.getChemicalById(missingId);

      expect(mockRepo.getChemicalById).toHaveBeenCalledTimes(1);
      expect(mockRepo.getChemicalById).toHaveBeenCalledWith(missingId);
      expect(result).toBeNull();
    });

    it('propagates repository errors when retrieval fails', async () => {
      mockRepo.getChemicalById.mockRejectedValue(new Error('Lookup failed'));

      await expect(service.getChemicalById(chemicalId)).rejects.toThrow(
        'Lookup failed',
      );
    });
  });

  // ── updateChemical ──────────────────────────────────────────────────────────

  describe('updateChemical', () => {
    it('delegates full updates and returns the updated chemical', async () => {
      const updates = {name: 'Chlorpyrifos', status: 'Restricted' as const};
      const updated = {...mockChemical, ...updates};
      mockRepo.updateChemical.mockResolvedValue(updated);

      const result = await service.updateChemical(chemicalId, updates, userId);

      expect(mockRepo.updateChemical).toHaveBeenCalledTimes(1);
      expect(mockRepo.updateChemical).toHaveBeenCalledWith(
        chemicalId,
        updates,
        userId,
      );
      expect(result).toEqual(updated);
    });

    it('supports partial updates with only status', async () => {
      const updates = {status: 'Restricted' as const};
      const updated = {...mockChemical, status: 'Restricted' as const};
      mockRepo.updateChemical.mockResolvedValue(updated);

      const result = await service.updateChemical(chemicalId, updates, userId);

      expect(mockRepo.updateChemical).toHaveBeenCalledTimes(1);
      expect(mockRepo.updateChemical).toHaveBeenCalledWith(
        chemicalId,
        updates,
        userId,
      );
      expect(result).toEqual(updated);
    });

    it('supports partial updates with only name', async () => {
      const updates = {name: 'Chlorpyrifos'};
      const updated = {...mockChemical, name: 'Chlorpyrifos'};
      mockRepo.updateChemical.mockResolvedValue(updated);

      const result = await service.updateChemical(chemicalId, updates, userId);

      expect(mockRepo.updateChemical).toHaveBeenCalledTimes(1);
      expect(mockRepo.updateChemical).toHaveBeenCalledWith(
        chemicalId,
        updates,
        userId,
      );
      expect(result).toEqual(updated);
    });

    it('returns null when chemical to update does not exist', async () => {
      const missingId = '000000000000000000000000';
      const updates = {status: 'Restricted' as const};
      mockRepo.updateChemical.mockResolvedValue(null);

      const result = await service.updateChemical(missingId, updates, userId);

      expect(mockRepo.updateChemical).toHaveBeenCalledTimes(1);
      expect(mockRepo.updateChemical).toHaveBeenCalledWith(
        missingId,
        updates,
        userId,
      );
      expect(result).toBeNull();
    });

    it('propagates BadRequestError (400) on duplicate name conflict', async () => {
      const updates = {name: 'Chlorpyrifos'};
      mockRepo.updateChemical.mockRejectedValue(
        new BadRequestError(
          'Chemical with name "Chlorpyrifos" already exists.',
        ),
      );

      await expect(
        service.updateChemical(chemicalId, updates, userId),
      ).rejects.toMatchObject({
        httpCode: 400,
        message: 'Chemical with name "Chlorpyrifos" already exists.',
      });
    });

    it('propagates unexpected repository errors', async () => {
      mockRepo.updateChemical.mockRejectedValue(new Error('Update failed'));

      await expect(
        service.updateChemical(chemicalId, {status: 'Restricted'}, userId),
      ).rejects.toThrow('Update failed');
    });
  });

  // ── deleteChemical ──────────────────────────────────────────────────────────

  describe('deleteChemical', () => {
    it('delegates chemicalId and returns true when deleted', async () => {
      mockRepo.deleteChemical.mockResolvedValue(true);

      const result = await service.deleteChemical(chemicalId);

      expect(mockRepo.deleteChemical).toHaveBeenCalledTimes(1);
      expect(mockRepo.deleteChemical).toHaveBeenCalledWith(chemicalId);
      expect(result).toBe(true);
    });

    it('returns false when chemical is not found or unchanged', async () => {
      const missingId = '000000000000000000000000';
      mockRepo.deleteChemical.mockResolvedValue(false);

      const result = await service.deleteChemical(missingId);

      expect(mockRepo.deleteChemical).toHaveBeenCalledTimes(1);
      expect(mockRepo.deleteChemical).toHaveBeenCalledWith(missingId);
      expect(result).toBe(false);
    });

    it('propagates repository errors on deletion failure', async () => {
      mockRepo.deleteChemical.mockRejectedValue(new Error('Delete failed'));

      await expect(service.deleteChemical(chemicalId)).rejects.toThrow(
        'Delete failed',
      );
    });
  });
});
