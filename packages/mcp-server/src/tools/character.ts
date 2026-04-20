import { z } from 'zod';
import { FoundryClient } from '../foundry-client.js';
import { Logger } from '../logger.js';
import { SystemRegistry } from '../systems/system-registry.js';
import { detectGameSystem, type GameSystem } from '../utils/system-detection.js';
import type { CharacterInfo, CharacterItem, CharacterEffect } from '@foundry-mcp/shared';

export interface CharacterToolsOptions {
  foundryClient: FoundryClient;
  logger: Logger;
  systemRegistry?: SystemRegistry;
}

interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

interface BridgeErrorResponse {
  success: false;
  error?: string;
}

interface ActorListItem {
  id: string;
  name: string;
  type: string;
  img?: string;
}

interface UseItemResult {
  success?: boolean;
  error?: string;
  actorName?: string;
  itemName?: string;
  targets?: unknown;
  [key: string]: unknown;
}

interface SearchItemsResult {
  success?: boolean;
  error?: string;
  characterName?: string;
  matches?: unknown[];
  [key: string]: unknown;
}

interface CharacterAction {
  name: string;
  type?: string;
  itemId?: string;
  traits?: string[];
  variants?: unknown[];
  ready?: boolean;
  description?: string;
  actions?: number | string;
}

interface Spell {
  id: string;
  name: string;
  level?: number;
  prepared?: boolean;
  expended?: boolean;
  traits?: string[];
  actionCost?: number | string;
  range?: string;
  target?: string;
  area?: string;
}

interface SpellcastingEntry {
  name: string;
  type?: string;
  tradition?: string;
  ability?: string;
  dc?: number;
  attack?: number;
  slots?: Record<string, unknown>;
  spells?: Spell[];
}

interface CharacterData extends CharacterInfo {
  actions?: CharacterAction[];
  spellcasting?: SpellcastingEntry[];
}

interface AbilityScore {
  value?: number;
  mod?: number;
}

interface SkillData {
  value?: number;
  proficient?: boolean;
  ability?: string;
}

interface SaveData {
  value?: number;
  proficient?: boolean;
}

interface HitPoints {
  value?: number;
  max?: number;
  temp?: number;
}

interface ArmorClass {
  value?: number;
}

interface Attributes {
  hp?: HitPoints;
  ac?: ArmorClass;
}

interface LevelDetail {
  value?: number;
}

interface Details {
  level?: LevelDetail;
  class?: unknown;
  race?: unknown;
  ancestry?: unknown;
}

interface ActorSystem {
  abilities?: Record<string, unknown>;
  skills?: Record<string, unknown>;
  saves?: Record<string, unknown>;
  attributes?: Attributes;
  details?: Details;
  level?: number;
}

interface ItemTraits {
  value?: string[];
  rarity?: string;
}

interface ItemLevelObject {
  value?: number;
}

interface ItemActionType {
  value?: string;
}

interface ItemSystem {
  quantity?: number;
  traits?: ItemTraits;
  level?: ItemLevelObject | number;
  actionType?: ItemActionType;
  description?: { value?: string } | string;
  actions?: { value?: number | string };
  equipped?: unknown;
  attunement?: unknown;
}

interface FormattedItem {
  id: string;
  name: string;
  type: string;
  quantity?: number;
  traits?: string[];
  rarity?: string;
  level?: number;
  actionType?: string;
  equipped?: unknown;
  attunement?: unknown;
}

interface FormattedAction {
  name: string;
  type?: string;
  traits?: string[];
  actionCost?: number | string;
  itemId?: string;
}

interface FormattedSpell {
  id: string;
  name: string;
  level?: number;
  prepared?: false;
  expended?: true;
  traits?: string[];
  actionCost?: number | string;
  range?: string;
  target?: string;
  area?: string;
}

interface FormattedSpellcasting {
  name: string;
  type?: string;
  tradition?: string;
  ability?: string;
  dc?: number;
  attack?: number;
  slots?: Record<string, unknown>;
  spells?: FormattedSpell[];
  spellCount?: number;
}

interface FormattedEffect {
  id: string;
  name: string;
  disabled: boolean;
  duration: { type: string; remaining?: number } | null;
  hasIcon: boolean;
}

interface BasicInfo {
  hitPoints?: { current?: number; max?: number; temp: number };
  armorClass?: number;
  level?: number;
  class?: unknown;
  race?: unknown;
  ancestry?: unknown;
}

interface CharacterResponse {
  id: string;
  name: string;
  type: string;
  basicInfo: BasicInfo;
  stats: Record<string, unknown>;
  items: FormattedItem[];
  effects: FormattedEffect[];
  hasImage: boolean;
  actions?: FormattedAction[];
  spellcasting?: FormattedSpellcasting[];
}

export class CharacterTools {
  private foundryClient: FoundryClient;
  private logger: Logger;
  private systemRegistry: SystemRegistry | null;
  private cachedGameSystem: GameSystem | null = null;

  constructor({ foundryClient, logger, systemRegistry }: CharacterToolsOptions) {
    this.foundryClient = foundryClient;
    this.logger = logger.child({ component: 'CharacterTools' });
    this.systemRegistry = systemRegistry ?? null;
  }

  /**
   * Get or detect the game system (cached)
   */
  private async getGameSystem(): Promise<GameSystem> {
    if (!this.cachedGameSystem) {
      this.cachedGameSystem = await detectGameSystem(this.foundryClient, this.logger);
    }
    return this.cachedGameSystem;
  }

  /**
   * Tool: get-character
   * Retrieve detailed information about a specific character
   */
  getToolDefinitions(): ToolDefinition[] {
    return [
      {
        name: 'get-character',
        description:
          'Retrieve character information optimized for minimal token usage. Returns: full stats (abilities, skills, saves, AC, HP), action names, active effects/conditions (name only), and ALL items with minimal metadata (name, type, equipped status) without descriptions. PF2e-specific: includes traits arrays for items/actions, action costs, rarity, and level. D&D 5e-specific: includes attunement status. Perfect for filtering (e.g., "deviant" trait feats, "fire" trait spells in PF2e), checking equipment, or identifying what to investigate further. Use get-character-entity to fetch full details for specific items, actions, spells, or effects.',
        inputSchema: {
          type: 'object',
          properties: {
            identifier: {
              type: 'string',
              description:
                'Character identifier: name or ID, or use "@self"/"@me" to refer to your assigned character.'
            }
          },
          required: ['identifier']
        }
      },
      {
        name: 'get-character-entity',
        description:
          'Retrieve full details for a specific entity from a character. Works for items (feats, equipment, spells), actions (strikes, special abilities), or effects/conditions. Returns complete description and all system data. Use this after get-character when you need detailed information about a specific entity.',
        inputSchema: {
          type: 'object',
          properties: {
            characterIdentifier: {
              type: 'string',
              description:
                'Character identifier: name or ID, or use "@self"/"@me" to refer to your assigned character.'
            },
            entityIdentifier: {
              type: 'string',
              description:
                'Entity name or ID (can be item ID, action name, spell name, or effect name)'
            }
          },
          required: ['characterIdentifier', 'entityIdentifier']
        }
      },
      {
        name: 'list-characters',
        description: 'List all available characters with basic information',
        inputSchema: {
          type: 'object',
          properties: {
            type: {
              type: 'string',
              description: 'Optional filter by character type (e.g., "character", "npc")'
            }
          }
        }
      },
      {
        name: 'use-item',
        description:
          'Use an item on a character (cast spell, use ability, activate feature, consume item). Opens the item dialog in Foundry VTT for the GM to configure options and confirm. Optionally specify targets by name. Returns immediately with status "initiated" - tell the user to check Foundry for any dialogs. Works across systems: D&D 5e, PF2e, DSA5. Use get-character or search-character-items first to see available items/spells.',
        inputSchema: {
          type: 'object',
          properties: {
            actorIdentifier: {
              type: 'string',
              description:
                'Character identifier: name or ID, or use "@self"/"@me" to refer to your assigned character.'
            },
            itemIdentifier: {
              type: 'string',
              description: 'Item name or ID (spell, feat, equipment, consumable, etc.)'
            },
            targets: {
              type: 'array',
              items: { type: 'string' },
              description:
                'Target character/token names or IDs. Use ["self"] to target the caster. If omitted, GM selects targets in Foundry.'
            },
            consume: {
              type: 'boolean',
              description: 'Whether to consume charges/uses (default: true)'
            },
            spellLevel: {
              type: 'number',
              description: 'For spells: cast at a higher level than base (D&D 5e upcasting)'
            }
          },
          required: ['actorIdentifier', 'itemIdentifier']
        }
      },
      {
        name: 'search-character-items',
        description:
          "Search within a character's items, spells, actions, and effects. More token-efficient than get-character when you need specific items. Supports text search (name/description) and type filtering. Returns matching items with full details including targeting info for spells. Use this to find specific spells, equipment, feats, or abilities without loading the entire character.",
        inputSchema: {
          type: 'object',
          properties: {
            characterIdentifier: {
              type: 'string',
              description:
                'Character identifier: name or ID, or use "@self"/"@me" to refer to your assigned character.'
            },
            query: {
              type: 'string',
              description:
                'Text to search for in item names and descriptions (case-insensitive). Leave empty to return all items of specified type.'
            },
            type: {
              type: 'string',
              description:
                'Filter by item type: "spell", "weapon", "armor", "equipment", "consumable", "feat", "feature", "action", "effect", or system-specific types. Leave empty to search all types.'
            },
            category: {
              type: 'string',
              description:
                'Additional category filter. For spells: "cantrip", "prepared", "innate", "focus". For items: "equipped", "carried", "invested".'
            },
            limit: {
              type: 'number',
              description: 'Maximum number of results to return (default: 20)'
            }
          },
          required: ['characterIdentifier']
        }
      }
    ];
  }

  async handleGetCharacter(args: unknown): Promise<unknown> {
    const schema = z.object({
      identifier: z.string().min(1, 'Character identifier cannot be empty')
    });

    const { identifier } = schema.parse(args);

    this.logger.info('Getting character information', { identifier });

    try {
      const characterData = (await this.foundryClient.query('foundry-mcp-bridge.getCharacterInfo', {
        characterName: identifier
      })) as CharacterData | BridgeErrorResponse;

      if ('success' in characterData && characterData.success === false) {
        throw new Error(characterData.error ?? 'Access denied');
      }

      const character = characterData as CharacterData;

      this.logger.debug('Successfully retrieved character data', {
        characterId: character.id,
        characterName: character.name
      });

      return await this.formatCharacterResponse(character);
    } catch (error) {
      this.logger.error('Failed to get character information', error);
      throw new Error(
        `Failed to retrieve character "${identifier}": ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  async handleGetCharacterEntity(args: unknown): Promise<unknown> {
    const schema = z.object({
      characterIdentifier: z.string().min(1, 'Character identifier cannot be empty'),
      entityIdentifier: z.string().min(1, 'Entity identifier cannot be empty')
    });

    const { characterIdentifier, entityIdentifier } = schema.parse(args);

    this.logger.info('Getting character entity', { characterIdentifier, entityIdentifier });

    try {
      const characterData = (await this.foundryClient.query('foundry-mcp-bridge.getCharacterInfo', {
        characterName: characterIdentifier
      })) as CharacterData | BridgeErrorResponse;

      if ('success' in characterData && characterData.success === false) {
        throw new Error(characterData.error ?? 'Access denied');
      }

      const character = characterData as CharacterData;

      let entity: CharacterItem | CharacterAction | CharacterEffect | undefined;
      let entityType: 'item' | 'action' | 'effect' | null = null;

      // 1. Try to find as an item (by ID or name)
      entity = character.items?.find(
        (i: CharacterItem) =>
          i.id === entityIdentifier || i.name.toLowerCase() === entityIdentifier.toLowerCase()
      );
      if (entity) {
        entityType = 'item';
      }

      // 2. Try to find as an action (by name)
      if (!entity && character.actions) {
        entity = character.actions.find(
          (a: CharacterAction) => a.name.toLowerCase() === entityIdentifier.toLowerCase()
        );
        if (entity) {
          entityType = 'action';
        }
      }

      // 3. Try to find as an effect (by name)
      if (!entity && character.effects) {
        entity = character.effects.find(
          (e: CharacterEffect) => e.name.toLowerCase() === entityIdentifier.toLowerCase()
        );
        if (entity) {
          entityType = 'effect';
        }
      }

      if (!entity) {
        throw new Error(
          `Entity "${entityIdentifier}" not found on character "${characterIdentifier}". Tried items, actions, and effects.`
        );
      }

      this.logger.debug('Successfully retrieved entity', {
        entityType,
        entityName: entity.name
      });

      if (entityType === 'item') {
        const item = entity as CharacterItem;
        const system = (item.system ?? {}) as ItemSystem;
        const description =
          typeof system.description === 'object' && system.description !== null
            ? (system.description.value ?? '')
            : ((system.description as string | undefined) ?? '');
        const level =
          typeof system.level === 'object' && system.level !== null
            ? system.level.value
            : (system.level as number | undefined);

        return {
          entityType: 'item',
          id: item.id,
          name: item.name,
          type: item.type,
          description,
          traits: system.traits?.value ?? [],
          rarity: system.traits?.rarity ?? 'common',
          level,
          actionType: system.actionType?.value,
          actions: system.actions?.value,
          quantity: system.quantity ?? 1,
          equipped: system.equipped,
          attunement: system.attunement,
          hasImage: !!item.img,
          system: item.system
        };
      } else if (entityType === 'action') {
        const action = entity as CharacterAction;
        return {
          entityType: 'action',
          name: action.name,
          type: action.type,
          itemId: action.itemId,
          traits: action.traits ?? [],
          variants: action.variants ?? [],
          ready: action.ready,
          description: action.description ?? 'Action from character strikes/abilities'
        };
      } else if (entityType === 'effect') {
        const effect = entity as CharacterEffect & {
          description?: string;
          traits?: string[];
        };
        return {
          ...effect,
          entityType: 'effect',
          id: effect.id,
          name: effect.name,
          description: effect.description ?? effect.name,
          traits: effect.traits ?? [],
          duration: effect.duration
        };
      }

      return entity;
    } catch (error) {
      this.logger.error('Failed to get character entity', error);
      throw new Error(
        `Failed to retrieve entity "${entityIdentifier}" from character "${characterIdentifier}": ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  async handleListCharacters(args: unknown): Promise<unknown> {
    const schema = z.object({
      type: z.string().optional()
    });

    const { type } = schema.parse(args);

    this.logger.info('Listing characters', { type });

    try {
      const actors = (await this.foundryClient.query('foundry-mcp-bridge.listActors', {
        type
      })) as ActorListItem[];

      this.logger.debug('Successfully retrieved character list', { count: actors.length });

      return {
        characters: actors.map((actor: ActorListItem) => ({
          id: actor.id,
          name: actor.name,
          type: actor.type,
          hasImage: !!actor.img
        })),
        total: actors.length,
        filtered: type ? `Filtered by type: ${type}` : 'All characters'
      };
    } catch (error) {
      this.logger.error('Failed to list characters', error);
      throw new Error(
        `Failed to list characters: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  async handleUseItem(args: unknown): Promise<unknown> {
    const schema = z.object({
      actorIdentifier: z.string().min(1, 'Actor identifier cannot be empty'),
      itemIdentifier: z.string().min(1, 'Item identifier cannot be empty'),
      targets: z.array(z.string()).optional(),
      consume: z.boolean().optional(),
      spellLevel: z.number().optional(),
      skipDialog: z.boolean().optional()
    });

    const { actorIdentifier, itemIdentifier, targets, consume, spellLevel, skipDialog } =
      schema.parse(args);

    this.logger.info('Using item', {
      actorIdentifier,
      itemIdentifier,
      targets,
      consume,
      spellLevel,
      skipDialog
    });

    try {
      const result = (await this.foundryClient.query('foundry-mcp-bridge.useItem', {
        actorIdentifier,
        itemIdentifier,
        targets,
        options: {
          consume: consume ?? true,
          spellLevel,
          skipDialog: skipDialog ?? true
        }
      })) as UseItemResult;

      if (result?.success === false) {
        throw new Error(result.error ?? 'Access denied');
      }

      this.logger.debug('Successfully used item', {
        actorName: result.actorName,
        itemName: result.itemName,
        targets: result.targets
      });

      return result;
    } catch (error) {
      this.logger.error('Failed to use item', error);
      throw new Error(
        `Failed to use item "${itemIdentifier}": ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  async handleSearchCharacterItems(args: unknown): Promise<unknown> {
    const schema = z.object({
      characterIdentifier: z.string().min(1, 'Character identifier cannot be empty'),
      query: z.string().optional(),
      type: z.string().optional(),
      category: z.string().optional(),
      limit: z.number().optional()
    });

    const { characterIdentifier, query, type, category, limit } = schema.parse(args);

    this.logger.info('Searching character items', {
      characterIdentifier,
      query,
      type,
      category,
      limit
    });

    try {
      const result = (await this.foundryClient.query('foundry-mcp-bridge.searchCharacterItems', {
        characterIdentifier,
        query,
        type,
        category,
        limit: limit ?? 20
      })) as SearchItemsResult;

      if (result?.success === false) {
        throw new Error(result.error ?? 'Access denied');
      }

      this.logger.debug('Successfully searched character items', {
        characterName: result.characterName,
        matchCount: result.matches?.length ?? 0
      });

      return result;
    } catch (error) {
      this.logger.error('Failed to search character items', error);
      throw new Error(
        `Failed to search items for "${characterIdentifier}": ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  private async formatCharacterResponse(characterData: CharacterData): Promise<CharacterResponse> {
    const response: CharacterResponse = {
      id: characterData.id,
      name: characterData.name,
      type: characterData.type,
      basicInfo: this.extractBasicInfo(characterData),
      stats: await this.extractStats(characterData),
      items: this.formatItems(characterData.items ?? []),
      effects: this.formatEffects(characterData.effects ?? []),
      hasImage: !!characterData.img
    };

    if (characterData.actions && characterData.actions.length > 0) {
      response.actions = this.formatActions(characterData.actions);
    }

    if (characterData.spellcasting && characterData.spellcasting.length > 0) {
      response.spellcasting = this.formatSpellcasting(characterData.spellcasting);
    }

    return response;
  }

  private formatSpellcasting(spellcastingEntries: SpellcastingEntry[]): FormattedSpellcasting[] {
    return spellcastingEntries.map((entry: SpellcastingEntry) => {
      const formatted: FormattedSpellcasting = {
        name: entry.name
      };

      if (entry.type) {
        formatted.type = entry.type;
      }

      if (entry.tradition) {
        formatted.tradition = entry.tradition;
      }

      if (entry.ability) {
        formatted.ability = entry.ability;
      }

      if (entry.dc !== undefined) {
        formatted.dc = entry.dc;
      }
      if (entry.attack !== undefined) {
        formatted.attack = entry.attack;
      }

      if (entry.slots && Object.keys(entry.slots).length > 0) {
        formatted.slots = entry.slots;
      }

      if (entry.spells && entry.spells.length > 0) {
        formatted.spells = entry.spells.map((spell: Spell) => {
          const spellData: FormattedSpell = {
            id: spell.id,
            name: spell.name
          };

          if (spell.level !== undefined) {
            spellData.level = spell.level;
          }

          if (spell.prepared === false) {
            spellData.prepared = false;
          }

          if (spell.expended) {
            spellData.expended = true;
          }

          if (spell.traits && spell.traits.length > 0) {
            spellData.traits = spell.traits;
          }

          if (spell.actionCost !== undefined) {
            spellData.actionCost = spell.actionCost;
          }

          if (spell.range) {
            spellData.range = spell.range;
          }
          if (spell.target) {
            spellData.target = spell.target;
          }
          if (spell.area) {
            spellData.area = spell.area;
          }

          return spellData;
        });

        formatted.spellCount = entry.spells.length;
      }

      return formatted;
    });
  }

  private formatActions(actions: CharacterAction[]): FormattedAction[] {
    return actions.map((action: CharacterAction) => {
      const formatted: FormattedAction = {
        name: action.name
      };

      if (action.type) {
        formatted.type = action.type;
      }

      if (action.traits && action.traits.length > 0) {
        formatted.traits = action.traits;
      }

      if (action.actions !== undefined) {
        formatted.actionCost = action.actions;
      }

      if (action.itemId) {
        formatted.itemId = action.itemId;
      }

      return formatted;
    });
  }

  private extractBasicInfo(characterData: CharacterData): BasicInfo {
    const system = (characterData.system ?? {}) as ActorSystem;

    const basicInfo: BasicInfo = {};

    if (system.attributes) {
      if (system.attributes.hp) {
        const hp: { current?: number; max?: number; temp: number } = {
          temp: system.attributes.hp.temp ?? 0
        };
        if (system.attributes.hp.value !== undefined) {
          hp.current = system.attributes.hp.value;
        }
        if (system.attributes.hp.max !== undefined) {
          hp.max = system.attributes.hp.max;
        }
        basicInfo.hitPoints = hp;
      }
      if (system.attributes.ac?.value !== undefined) {
        basicInfo.armorClass = system.attributes.ac.value;
      }
    }

    if (system.details?.level?.value !== undefined) {
      basicInfo.level = system.details.level.value;
    } else if (system.level !== undefined) {
      basicInfo.level = system.level;
    }

    if (system.details?.class !== undefined) {
      basicInfo.class = system.details.class;
    }

    if (system.details?.race !== undefined) {
      basicInfo.race = system.details.race;
    } else if (system.details?.ancestry !== undefined) {
      basicInfo.ancestry = system.details.ancestry;
    }

    return basicInfo;
  }

  private async extractStats(characterData: CharacterData): Promise<Record<string, unknown>> {
    if (this.systemRegistry) {
      try {
        const gameSystem = await this.getGameSystem();
        const adapter = this.systemRegistry.getAdapter(gameSystem);

        if (adapter) {
          this.logger.debug('Using system adapter for character stats extraction', {
            system: gameSystem
          });
          return adapter.extractCharacterStats(characterData) as Record<string, unknown>;
        }
      } catch (error) {
        this.logger.warn('Failed to use system adapter, falling back to legacy extraction', {
          error
        });
      }
    }

    const system = (characterData.system ?? {}) as ActorSystem;
    const stats: {
      abilities?: Record<string, { score: number; modifier: number }>;
      skills?: Record<string, { value: number; proficient: boolean; ability: string }>;
      saves?: Record<string, { value: number; proficient: boolean }>;
    } = {};

    if (system.abilities) {
      stats.abilities = {};
      for (const [key, ability] of Object.entries(system.abilities)) {
        if (typeof ability === 'object' && ability !== null) {
          const a = ability as AbilityScore;
          stats.abilities[key] = {
            score: a.value ?? 10,
            modifier: a.mod ?? 0
          };
        }
      }
    }

    if (system.skills) {
      stats.skills = {};
      for (const [key, skill] of Object.entries(system.skills)) {
        if (typeof skill === 'object' && skill !== null) {
          const s = skill as SkillData;
          stats.skills[key] = {
            value: s.value ?? 0,
            proficient: s.proficient ?? false,
            ability: s.ability ?? ''
          };
        }
      }
    }

    if (system.saves) {
      stats.saves = {};
      for (const [key, save] of Object.entries(system.saves)) {
        if (typeof save === 'object' && save !== null) {
          const sv = save as SaveData;
          stats.saves[key] = {
            value: sv.value ?? 0,
            proficient: sv.proficient ?? false
          };
        }
      }
    }

    return stats;
  }

  private formatItems(items: CharacterItem[]): FormattedItem[] {
    return items.map((item: CharacterItem) => {
      const system = (item.system ?? {}) as ItemSystem;

      const formattedItem: FormattedItem = {
        id: item.id,
        name: item.name,
        type: item.type
      };

      if (system.quantity !== undefined && system.quantity !== 1) {
        formattedItem.quantity = system.quantity;
      }

      if (system.traits?.value) {
        formattedItem.traits = Array.isArray(system.traits.value) ? system.traits.value : [];
      }

      if (system.traits?.rarity) {
        formattedItem.rarity = system.traits.rarity;
      }

      if (typeof system.level === 'object' && system.level !== null) {
        if (system.level.value !== undefined) {
          formattedItem.level = system.level.value;
        }
      } else if (typeof system.level === 'number') {
        formattedItem.level = system.level;
      }

      if (system.actionType?.value) {
        formattedItem.actionType = system.actionType.value;
      }

      if (system.equipped !== undefined) {
        formattedItem.equipped = system.equipped;
      }

      if (system.attunement !== undefined) {
        formattedItem.attunement = system.attunement;
      }

      return formattedItem;
    });
  }

  private formatEffects(effects: CharacterEffect[]): FormattedEffect[] {
    return effects.map((effect: CharacterEffect) => {
      const duration: { type: string; remaining?: number } | null = effect.duration
        ? effect.duration.remaining !== undefined
          ? { type: effect.duration.type, remaining: effect.duration.remaining }
          : { type: effect.duration.type }
        : null;

      return {
        id: effect.id,
        name: effect.name,
        disabled: effect.disabled,
        duration,
        hasIcon: !!effect.icon
      };
    });
  }
}
