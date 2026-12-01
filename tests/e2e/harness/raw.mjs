/**
 * Operations that the public API does not have: a send to several recipients,
 * a BFA issue and a mint. They run on the engine's own WASM wallet (boot with
 * `raw: true`), so the specs read the history they make through the engine.
 */
export function rawAccess(mod) {
  let wallet;
  let online;

  /** A `Recipient` from an invoice, as the engine's onchainSend builds it. */
  const recipient = (invoice) => {
    const parsed = new mod.WasmInvoice(invoice);
    const data = parsed.invoiceData();
    parsed.free();
    return {
      recipientId: data.recipientId,
      witnessData: null,
      assignment: data.assignment,
      transportEndpoints: data.transportEndpoints,
      publicKey: data.publicKey,
      encryption: data.encryption,
      expirationTimestamp: data.expirationTimestamp,
    };
  };

  return {
    runtime: {
      WasmWallet: {
        create: async (...args) => {
          wallet = await mod.WasmWallet.create(...args);
          const goOnline = wallet.goOnline.bind(wallet);
          wallet.goOnline = async (...params) =>
            (online = await goOnline(...params));
          return wallet;
        },
      },
      WasmInvoice: mod.WasmInvoice,
      restoreKeys: mod.restoreKeys,
      checkIndexerUrl: mod.checkIndexerUrl,
    },

    operations: {
      /** One send of `assetId` that pays every invoice what it asks for. */
      async send({ assetId, invoices, proxyEndpoint }) {
        const recipients = invoices.map(recipient);
        const begun = await wallet.sendBegin(
          online,
          { [assetId]: recipients },
          false,
          2n,
          1,
          // The operation must expire before its invoices.
          recipients[0].expirationTimestamp - 3600n,
          proxyEndpoint,
          null,
          false
        );
        const { txid } = await wallet.sendEnd(
          online,
          wallet.signPsbt(begun.psbt)
        );
        return { txid };
      },

      issueAssetBfa({ bridge, chainId, mintRights }) {
        return wallet.issueAssetBfa(
          'E2EBFA',
          'E2E Bridged',
          0,
          mintRights,
          BigInt(chainId),
          bridge,
          null,
          false,
          null,
          false
        ).assetId;
      },

      async mintBegin({ assetId, invoice, beforeBlock, proxyEndpoint }) {
        const begun = await wallet.mintBegin(
          online,
          assetId,
          { ...recipient(invoice), expirationTimestamp: null },
          BigInt(beforeBlock),
          2n,
          1,
          proxyEndpoint
        );
        return { psbt: begun.psbt, opid: begun.details.opid };
      },

      async mintEnd({ psbt }) {
        const { txid } = await wallet.mintEnd(online, wallet.signPsbt(psbt));
        return { txid };
      },
    },
  };
}
