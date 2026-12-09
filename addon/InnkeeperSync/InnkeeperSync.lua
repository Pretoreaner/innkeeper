-- InnkeeperSync : export pour Innkeeper, le portail de guilde (WoW Forever, client de type Retail).
--
-- Rien n'est envoyé nulle part : l'addon remplit InnkeeperSyncDB, que le jeu écrit dans
-- WTF/Account/<COMPTE>/SavedVariables/InnkeeperSync.lua à la déconnexion (ou /reload).
-- Ce fichier se dépose ensuite sur le site. Chaque connexion d'un perso repart de zéro :
-- le fichier est commun à tous les persos du compte, et le site attribue les métiers et
-- recettes au perso connecté. La bêta de Forever ne relisait pas les SavedVariables ;
-- un jeu qui les relit ne doit pas mélanger les données de deux persos.
--
-- Contenu :
--   roster           registre de guilde (niveau, classe, rang, dernière connexion)
--   guildProfessions métiers de tous les membres, avec leur niveau (onglet Métiers de guilde)
--   professions      métiers du perso connecté
--   recipes          recettes connues et recharges en cours, pour chaque fenêtre de métier ouverte pendant la session
--   guildBank        or et objets de la banque de guilde, si elle a été ouverte pendant la session

local ADDON = "InnkeeperSync"
local FORMAT_VERSION = 1

-- Remis à zéro à la connexion (PLAYER_LOGIN).
InnkeeperSyncDB = InnkeeperSyncDB

local function log(msg)
	print("|cffd4a017Innkeeper|r " .. msg)
end

-- Meldungen in der Sprache des Spiels (deDE, frFR), sonst Englisch.
local TEXTS = {
	enUS = {
		recipes = "%d %s recipes saved.",
		summary = "Roster: %d members. Guild professions: %d entries. Recipes: %d profession(s).",
		reload = "Type /reload (or log out) to write the file, then upload it to the site.",
		bankTooFast = "Guild bank closed too quickly: open it again for two seconds to save it.",
		bankSaved = "Guild bank saved: %d different item(s), %d tab(s), %d gold.",
	},
	deDE = {
		recipes = "%d Rezepte für %s gespeichert.",
		summary = "Gildenverzeichnis: %d Mitglieder. Gildenberufe: %d Einträge. Rezepte: %d Beruf(e).",
		reload = "Tippe /reload (oder logge dich aus), damit das Spiel die Datei schreibt, und lade sie dann auf der Seite hoch.",
		bankTooFast = "Gildenbank zu schnell geschlossen: Öffne sie noch einmal für zwei Sekunden, um sie zu speichern.",
		bankSaved = "Gildenbank gespeichert: %d verschiedene Gegenstände, %d Fach/Fächer, %d Gold.",
	},
	frFR = {
		recipes = "%d recettes de %s enregistrées.",
		summary = "Registre : %d membres. Métiers de guilde : %d entrées. Recettes : %d métier(s).",
		reload = "Tape /reload (ou déconnecte-toi) pour écrire le fichier, puis dépose-le sur le site.",
		bankTooFast = "Banque de guilde fermée trop vite : rouvre-la deux secondes pour l'enregistrer.",
		bankSaved = "Banque de guilde enregistrée : %d objet(s) différent(s), %d onglet(s), %d po.",
	},
}
local L = TEXTS[(GetLocale and GetLocale()) or "enUS"] or TEXTS.enUS

-- Appel protégé : une fonction absente ou en erreur ne doit jamais bloquer l'export.
-- Toutes les valeurs sont transmises : GetGuildTradeSkillInfo renvoie le niveau en 13e.
local function passOn(ok, ...)
	if ok then return ... end
	return nil
end
local function try(fn, ...)
	if type(fn) ~= "function" then return nil end
	return passOn(pcall(fn, ...))
end

local function stripRealm(name)
	if not name then return nil end
	return (name:gsub("%-.*$", ""))
end

local function header()
	local name = UnitName("player")
	local _, classFile = UnitClass("player")
	local _, raceFile = UnitRace("player")
	local guild, rankName = try(GetGuildInfo, "player")
	InnkeeperSyncDB.format = FORMAT_VERSION
	InnkeeperSyncDB.exportedAt = (try(GetServerTime)) or time()
	InnkeeperSyncDB.locale = try(GetLocale)
	InnkeeperSyncDB.player = {
		name = name,
		level = UnitLevel("player"),
		class = classFile,
		race = raceFile,
		faction = (try(UnitFactionGroup, "player")),
		guild = guild,
		rank = rankName,
	}
end

local function readRoster()
	if not IsInGuild() then return end
	local total = try(GetNumGuildMembers) or 0
	if total == 0 then return end
	local roster = {}
	-- Notizen und Zone für die Seite der Gilde (Pretoreaner/innkeeper, ab 1.5.0). Offiziersnotizen
	-- nur, wenn der Spieler sie im Spiel selbst sehen darf; die Seite zeigt sie nur Offizieren.
	local officer = (try(CanViewOfficerNote) or try(C_GuildInfo and C_GuildInfo.CanViewOfficerNote)) and true or false
	local text = function(v) return (type(v) == "string" and v ~= "") and v or nil end
	for i = 1, total do
		local name, rankName, rankIndex, level, _, zone, note, officerNote, online, _, classFile = try(GetGuildRosterInfo, i)
		if name then
			local years, months, days, hours = try(GetGuildRosterLastOnline, i)
			roster[#roster + 1] = {
				name = stripRealm(name),
				level = level,
				class = classFile,
				rank = rankName,
				rankIndex = rankIndex,
				online = online and true or false,
				offline = { years = years or 0, months = months or 0, days = days or 0, hours = hours or 0 },
				note = text(note),
				officerNote = officer and text(officerNote) or nil,
				zone = online and text(zone) or nil,
			}
		end
	end
	InnkeeperSyncDB.officerNotes = officer
	-- Nachricht des Tages und Gildeninformationen.
	InnkeeperSyncDB.guildInfo = { motd = text(try(GetGuildRosterMOTD)), info = text(try(GetGuildInfoText)) }
	InnkeeperSyncDB.roster = roster
	InnkeeperSyncDB.rosterAt = (try(GetServerTime)) or time()
end

-- Onglet « Métiers » de la guilde : des en-têtes (un par métier) suivis de leurs membres.
local function readGuildProfessions()
	if not IsInGuild() then return end
	-- Tout déplier : les membres d'un métier replié ne sont pas listés.
	for _ = 1, 3 do
		local expanded = false
		for i = 1, (try(GetNumGuildTradeSkill) or 0) do
			local skillID, collapsed, _, headerName = try(GetGuildTradeSkillInfo, i)
			if headerName and collapsed and skillID then
				try(ExpandGuildTradeSkillHeader, skillID)
				expanded = true
			end
		end
		if not expanded then break end
	end

	local result, current = {}, nil
	for i = 1, (try(GetNumGuildTradeSkill) or 0) do
		local skillID, _, _, headerName, _, _, _, playerName, _, _, _, _, skill = try(GetGuildTradeSkillInfo, i)
		if headerName then
			current = { skillLine = skillID, name = headerName, members = {} }
			result[#result + 1] = current
		elseif current and playerName then
			current.members[#current.members + 1] = { name = stripRealm(playerName), skill = skill }
		end
	end
	if #result > 0 then
		InnkeeperSyncDB.guildProfessions = result
	end
end

local function readOwnProfessions()
	local list = {}
	-- Les emplacements vides valent nil (1, nil, nil, 2…) : ipairs s'arrêterait au premier.
	local slots = { try(GetProfessions) }
	for slot = 1, 6 do
		local index = slots[slot]
		if index then
			local name, _, rank, maxRank, _, _, skillLine = try(GetProfessionInfo, index)
			if name then
				list[#list + 1] = { skillLine = skillLine, name = name, skill = rank, max = maxRank }
			end
		end
	end
	InnkeeperSyncDB.professions = list
end

-- Recharges en cours (transmutations, étoffe lunaire…), avec l'heure à laquelle chacune se termine.
-- Le Tamis à sel des travailleurs du cuir est un objet : il est listé, prêt ou non, s'ils le possèdent.
local LEATHERWORKING, SALT_SHAKER, SALT_SHAKER_SPELL = 165, 15846, 19566
local tradeOpen, cooldownsPending = false, false

local function saltShaker(now)
	if ((try(C_Item and C_Item.GetItemCount or GetItemCount, SALT_SHAKER, true)) or 0) < 1 then return nil end
	local start, duration = try(C_Container and C_Container.GetItemCooldown or GetItemCooldown, SALT_SHAKER)
	if not start then return nil end
	-- Après un redémarrage du PC, le départ peut dépasser GetTime() d'un tour du compteur
	-- de millisecondes sur 32 bits (49 j 17 h) : on le ramène.
	local clock = GetTime()
	if start > clock then start = start - 2 ^ 32 / 1000 end
	local left = start > 0 and (start + duration - clock) or 0
	return { id = SALT_SHAKER_SPELL, readyAt = left > 1 and math.floor(now + left) or nil }
end

local function readCooldowns(entry)
	local now = (try(GetServerTime)) or time()
	local list = {}
	for _, recipe in ipairs(entry.list) do
		local left = try(C_TradeSkillUI.GetRecipeCooldown, recipe.id)
		if left and left > 0 then list[#list + 1] = { id = recipe.id, readyAt = math.floor(now + left) } end
	end
	if entry.skillLine == LEATHERWORKING then list[#list + 1] = try(saltShaker, now) end
	entry.cooldowns = { at = now, list = list }
end

-- Après une fabrication, fenêtre ouverte : la recharge n'est connue du jeu qu'un instant plus tard.
local function readCooldownsSoon()
	if not tradeOpen or cooldownsPending then return end
	cooldownsPending = true
	C_Timer.After(0.5, function()
		cooldownsPending = false
		local base = tradeOpen and try(C_TradeSkillUI.IsTradeSkillReady) and try(C_TradeSkillUI.GetBaseProfessionInfo)
		local entry = base and base.professionID and (InnkeeperSyncDB.recipes or {})["skill" .. base.professionID]
		if entry then try(readCooldowns, entry) end
	end)
end

-- Recettes : seulement quand le joueur ouvre la fenêtre d'un de SES métiers.
local function readRecipes()
	if not C_TradeSkillUI or not try(C_TradeSkillUI.IsTradeSkillReady) then return end
	if try(C_TradeSkillUI.IsTradeSkillLinked) or try(C_TradeSkillUI.IsTradeSkillGuild) then return end
	local base = try(C_TradeSkillUI.GetBaseProfessionInfo)
	if not base or not base.professionID then return end
	-- Sous-section de la fenêtre du métier (« Bandages », « Remèdes »…), pour que le site range
	-- les recettes comme le jeu. Rangées dans l'ordre du jeu (uiOrder), sinon dans celui de la liste.
	local categories = {}
	local function category(categoryID)
		if not categoryID then return nil end
		if categories[categoryID] == nil then
			local c = try(C_TradeSkillUI.GetCategoryInfo, categoryID)
			categories[categoryID] = (c and c.name) and { name = c.name, order = c.uiOrder } or false
		end
		return categories[categoryID] or nil
	end
	-- Composants d'une fabrication (objet, quantité), pour que le site estime leur coût à l'hôtel
	-- des ventes. API récente (GetRecipeSchematic), sinon l'ancienne (GetRecipeReagentInfo).
	local function itemName(itemID)
		return (try(C_Item and C_Item.GetItemNameByID, itemID)) or (try(GetItemInfo, itemID))
	end
	local function reagents(recipeID)
		local list = {}
		local schematic = try(C_TradeSkillUI.GetRecipeSchematic, recipeID, false)
		if schematic and schematic.reagentSlotSchematics then
			for _, slot in ipairs(schematic.reagentSlotSchematics) do
				local first = slot.reagents and slot.reagents[1]
				-- Les emplacements facultatifs (améliorations) ne comptent pas.
				if first and first.itemID and slot.required ~= false then
					list[#list + 1] = { id = first.itemID, name = itemName(first.itemID), count = slot.quantityRequired or 1 }
				end
			end
			if #list > 0 then
				local made = schematic.quantityMin
				return list, (made and made > 1) and made or nil
			end
		end
		for i = 1, (try(C_TradeSkillUI.GetRecipeNumReagents, recipeID) or 0) do
			local name, _, count = try(C_TradeSkillUI.GetRecipeReagentInfo, recipeID, i)
			local link = try(C_TradeSkillUI.GetRecipeReagentItemLink, recipeID, i)
			local itemID = link and tonumber(link:match("item:(%d+)"))
			if itemID then list[#list + 1] = { id = itemID, name = name, count = count or 1 } end
		end
		return (#list > 0) and list or nil, nil
	end
	local learned = {}
	for index, recipeID in ipairs(try(C_TradeSkillUI.GetAllRecipeIDs) or {}) do
		local info = try(C_TradeSkillUI.GetRecipeInfo, recipeID)
		if info and info.learned then
			local c = category(info.categoryID)
			local parts, made = reagents(recipeID)
			learned[#learned + 1] = { id = recipeID, name = info.name, category = c and c.name, reagents = parts, made = made, order = c and c.order or 100000, index = index }
		end
	end
	table.sort(learned, function(a, b)
		if a.order ~= b.order then return a.order < b.order end
		return a.index < b.index
	end)
	for _, r in ipairs(learned) do r.order, r.index = nil, nil end
	-- Rangées par métier : rouvrir une fenêtre remplace la liste au lieu de la doubler.
	InnkeeperSyncDB.recipes = InnkeeperSyncDB.recipes or {}
	local key = "skill" .. base.professionID
	local previous = InnkeeperSyncDB.recipes[key]
	InnkeeperSyncDB.recipes[key] = {
		skillLine = base.professionID,
		name = base.professionName,
		skill = base.skillLevel,
		list = learned,
	}
	try(readCooldowns, InnkeeperSyncDB.recipes[key])
	tradeOpen = true
	-- Le jeu relance TRADE_SKILL_LIST_UPDATE à chaque fabrication ou point de compétence, fenêtre
	-- ouverte : on ne prévient que si le nombre de recettes connues change.
	if not previous or #previous.list ~= #learned then
		log(L.recipes:format(#learned, base.professionName or "?"))
	end
end

-- Banque de guilde : lisible seulement quand sa fenêtre est ouverte. Les onglets que le joueur n'a
-- pas le droit de voir sont signalés (viewable = false) : ils ne sont pas vides pour autant.
local GUILD_BANKER = (Enum and Enum.PlayerInteractionType and Enum.PlayerInteractionType.GuildBanker) or 10
local SLOTS_PER_TAB = 98
local bankOpen, bankPending, bankRead = false, false, false

local function readGuildBank()
	if not bankOpen then return end
	local tabs = {}
	for tab = 1, (try(GetNumGuildBankTabs) or 0) do
		local name, _, viewable = try(GetGuildBankTabInfo, tab)
		local items, byKey = {}, {}
		for slot = 1, (viewable and SLOTS_PER_TAB or 0) do
			local link = try(GetGuildBankItemLink, tab, slot)
			local id = link and tonumber(link:match("item:(%d+)"))
			if id then
				local _, count, _, _, quality = try(GetGuildBankItemInfo, tab, slot)
				local label = link:match("%[(.-)%]")
				-- Les piles d'un même objet sont additionnées. Le nom compte aussi : un équipement
				-- « de l'ours » et un autre « du singe » ont le même numéro.
				local key = id .. ":" .. (label or "")
				if not byKey[key] then
					-- Famille d'objet (consommable, recette, armure…), pour que le site les range.
					local classID = select(6, try(C_Item and C_Item.GetItemInfoInstant, id))
					byKey[key] = { id = id, name = label, quality = quality, class = classID, count = 0 }
					items[#items + 1] = byKey[key]
				end
				byKey[key].count = byKey[key].count + (count or 1)
			end
		end
		tabs[tab] = { name = name, viewable = viewable and true or false, items = items }
	end
	InnkeeperSyncDB.guildBank = {
		guild = (try(GetGuildInfo, "player")),
		at = (try(GetServerTime)) or time(),
		money = try(GetGuildBankMoney),
		nextTabCost = try(GetGuildBankTabCost),
		tabs = tabs,
	}
	bankRead = true
end

-- Le contenu arrive du serveur onglet par onglet : on laisse une seconde aux autres.
local function readGuildBankSoon()
	if bankPending then return end
	bankPending = true
	C_Timer.After(1, function()
		bankPending = false
		readGuildBank()
	end)
end

local function openGuildBank()
	bankOpen, bankRead = true, false
	-- L'onglet affiché est demandé en dernier, pour qu'il reste l'onglet courant.
	local current = try(GetCurrentGuildBankTab)
	for tab = 1, (try(GetNumGuildBankTabs) or 0) do
		if tab ~= current then try(QueryGuildBankTab, tab) end
	end
	if current then try(QueryGuildBankTab, current) end
	readGuildBankSoon()
end

local function closeGuildBank()
	if not bankOpen then return end
	bankOpen = false
	if not bankRead then
		log(L.bankTooFast)
		return
	end
	local bank, items = InnkeeperSyncDB.guildBank, 0
	for _, tab in ipairs(bank.tabs) do items = items + #tab.items end
	log(L.bankSaved:format(
		items, #bank.tabs, math.floor((bank.money or 0) / 10000)))
end

local frame = CreateFrame("Frame")
frame:RegisterEvent("PLAYER_LOGIN")
frame:RegisterEvent("GUILD_ROSTER_UPDATE")
frame:RegisterEvent("GUILD_TRADESKILL_UPDATE")
frame:RegisterEvent("SKILL_LINES_CHANGED")
frame:RegisterEvent("TRADE_SKILL_LIST_UPDATE")
frame:RegisterEvent("TRADE_SKILL_CLOSE")
frame:RegisterEvent("UNIT_SPELLCAST_SUCCEEDED")
frame:RegisterEvent("PLAYER_INTERACTION_MANAGER_FRAME_SHOW")
frame:RegisterEvent("PLAYER_INTERACTION_MANAGER_FRAME_HIDE")
frame:RegisterEvent("GUILDBANKBAGSLOTS_CHANGED")
frame:RegisterEvent("GUILDBANK_UPDATE_MONEY")
frame:SetScript("OnEvent", function(_, event, interaction)
	if event == "PLAYER_LOGIN" then
		-- Rien de la session d'un autre perso du compte : recettes, registre d'une autre guilde…
		InnkeeperSyncDB = {}
		header()
		readOwnProfessions()
		if IsInGuild() then try(C_GuildInfo and C_GuildInfo.GuildRoster) end
	elseif event == "GUILD_ROSTER_UPDATE" then
		readRoster()
		readGuildProfessions()
	elseif event == "GUILD_TRADESKILL_UPDATE" then
		readGuildProfessions()
	elseif event == "SKILL_LINES_CHANGED" then
		readOwnProfessions()
	elseif event == "TRADE_SKILL_LIST_UPDATE" then
		readRecipes()
	elseif event == "TRADE_SKILL_CLOSE" then
		tradeOpen = false
	elseif event == "UNIT_SPELLCAST_SUCCEEDED" then
		readCooldownsSoon()
	elseif event == "PLAYER_INTERACTION_MANAGER_FRAME_SHOW" then
		if interaction == GUILD_BANKER then openGuildBank() end
	elseif event == "PLAYER_INTERACTION_MANAGER_FRAME_HIDE" then
		if interaction == GUILD_BANKER then closeGuildBank() end
	elseif bankOpen then
		-- GUILDBANKBAGSLOTS_CHANGED, GUILDBANK_UPDATE_MONEY
		readGuildBankSoon()
	end
end)

SLASH_INNKEEPERSYNC1 = "/innkeeper"
SLASH_INNKEEPERSYNC2 = "/ik"
SlashCmdList.INNKEEPERSYNC = function()
	InnkeeperSyncDB = InnkeeperSyncDB or {}
	header()
	readOwnProfessions()
	if IsInGuild() then try(C_GuildInfo and C_GuildInfo.GuildRoster) end
	readRoster()
	readGuildProfessions()
	local professions = 0
	for _, p in ipairs(InnkeeperSyncDB.guildProfessions or {}) do professions = professions + #p.members end
	local crafts = 0
	for _ in pairs(InnkeeperSyncDB.recipes or {}) do crafts = crafts + 1 end
	log(L.summary:format(#(InnkeeperSyncDB.roster or {}), professions, crafts))
	log(L.reload)
end
